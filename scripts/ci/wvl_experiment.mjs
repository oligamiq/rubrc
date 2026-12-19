import assert from 'node:assert/strict';
import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {resolve, join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {STRONG_PROFILE} from './optimization_settings.mjs';

const exec = promisify(execFile);
// A probe must never silently become the current pair or run with legacy exits.
export function lifecycleMode(env) {
  const mode = env.RUBRC_LIFECYCLE ?? 'off';
  assert.ok(['off', 'probe', 'b', 'b-probe'].includes(mode), 'invalid RUBRC_LIFECYCLE');
  assert.ok(['0', '1'].includes(env.RUBRC_PAIR_SELECT ?? '1'), 'invalid RUBRC_PAIR_SELECT');
  if (mode !== 'off') {
    assert.equal(env.RUBRC_NATIVE_EXIT, '1', 'lifecycle requires RUBRC_NATIVE_EXIT=1');
    assert.equal(env.RUBRC_PAIR_SELECT, '0', 'lifecycle requires RUBRC_PAIR_SELECT=0');
    if (env.GITHUB_ACTIONS === 'true') {
      assert.equal(mode, 'b', 'no probes in Actions');
      assert.equal(env.RUBRC_HOSTED_MULTI, '1');
      assert.equal(env.GITHUB_EVENT_NAME, 'workflow_dispatch');
      assert.equal(env.GITHUB_REPOSITORY, 'oligamiq/rubrc');
      assert.equal(env.GITHUB_REF, 'refs/heads/perf/guest-lifecycle-multi-20261219');
    }
  }
  const fixture = env.RUBRC_LIFECYCLE_FIXTURE ?? '0';
  assert.ok(fixture === '0' || (fixture === '1' && mode.endsWith('probe')),
    'RUBRC_LIFECYCLE_FIXTURE=1 requires a probe');
  return mode;
}

const drains = mode => mode === 'b' || mode === 'b-probe';

export function experimentalVfsManifest(manifest, lifecycle = 'off') {
  assert.ok(!manifest.includes('waiter-aware-memory-lock'), 'experimental feature already configured');
  assert.match(manifest, /^\[features\]$/m, 'VFS features section missing');
  return manifest.replace(/^\[features\]$/m,
    '[features]\nwaiter-aware-memory-lock = ["wasi_virt_layer/waiter-aware-memory-lock"]' +
    (drains(lifecycle) ? '\nguest-lifecycle = ["native-guest-exit", "wasi_virt_layer/guest-drain"]' : ''));
}

export function vfsFeatures(mode, native = process.env.RUBRC_NATIVE_EXIT ?? '0', lifecycle = lifecycleMode(process.env)) {
  assert.ok(['baseline', 'waiter-aware', 'batching-off', 'batching-on'].includes(mode), 'invalid memory lock mode');
  assert.ok(['0', '1'].includes(native), 'RUBRC_NATIVE_EXIT must be 0 or 1');
  const features = mode === 'baseline' ? [] : ['waiter-aware-memory-lock'];
  if (native === '1') features.push('native-guest-exit');
  if (drains(lifecycle)) {
    assert.equal(native, '1');
    features.push('guest-lifecycle');
  }
  return features.length ? ['--features', features.join(',')] : [];
}

export function batchingSetting(mode) {
  vfsFeatures(mode);
  return mode === 'batching-on' ? 'on' : 'off';
}

export function validateBatchingEvidence(evidence, setting) {
  assert.ok(['off', 'on'].includes(setting), 'invalid batching setting');
  assert.equal(evidence.enabled, setting === 'on', 'observed batching mode mismatch');
  for (const key of ['scalarAccesses', 'acquires', 'elidedAcquires']) {
    assert.ok(Number.isSafeInteger(evidence[key]) && evidence[key] >= 0, `invalid batching counter ${key}`);
  }
  assert.ok(evidence.scalarAccesses > 0 && evidence.acquires > 0, 'missing scalar lowering evidence');
  assert.equal(evidence.acquires + evidence.elidedAcquires, evidence.scalarAccesses, 'batching counter mismatch');
  assert.equal(evidence.maxBatchOperators, 64, 'batching operator budget mismatch');
  if (setting === 'on') assert.ok(evidence.elidedAcquires > 0, 'batching enabled without actual elisions');
  else assert.equal(evidence.elidedAcquires, 0, 'disabled batching must not elide acquires');
  return evidence;
}

export function parseBatchingEvidence(text, setting) {
  const marker = '[wvl-memory-lock-batching] ';
  const records = text.split('\n').filter(line => line.includes(marker)).map(line => {
    return JSON.parse(line.slice(line.indexOf(marker) + marker.length).trim());
  });
  assert.equal(records.length, 1, 'exactly one actual lowering evidence record required');
  return validateBatchingEvidence(records[0], setting);
}

export function validateGate(revision, run) {
  assert.match(revision, /^[a-f0-9]{40}$/);
  assert.equal(run.head_sha, revision, 'gate revision mismatch');
  assert.equal(run.conclusion, 'success', 'WVL gate did not pass');
  assert.ok(['push', 'workflow_dispatch'].includes(run.event), 'gate must test the raw revision, not a PR merge');
  assert.equal(run.path, '.github/workflows/memory-lock.yml', 'unexpected gate workflow');
  assert.equal(run.head_repository?.full_name, 'oligamiq/wasi_virt_layer', 'unexpected gate repository');
}

export function validateResolution(metadata, wvlRoot, mode) {
  vfsFeatures(mode);
  const vfs = metadata.packages.find(pkg => pkg.name === 'vfs');
  assert.ok(vfs, 'VFS package missing');
  const node = metadata.resolve.nodes.find(node => node.id === vfs.id);
  const dependency = node?.deps.find(dep => dep.name === 'wasi_virt_layer');
  const library = metadata.packages.find(pkg => pkg.id === dependency?.pkg);
  assert.equal(library?.manifest_path, join(resolve(wvlRoot), 'wasi_virt_layer/Cargo.toml'), 'wrong WVL checkout');
  const features = metadata.resolve.nodes.find(node => node.id === library.id)?.features;
  assert.ok(features?.includes('threads') && features.includes('own-memory'), 'required VFS features missing');
  assert.equal(features.includes('waiter-aware-memory-lock'), mode !== 'baseline', 'resolved lock feature mismatch');
  assert.equal(features.includes('guest-drain'), drains(lifecycleMode(process.env)), 'resolved drain feature mismatch');
}

async function configure(wvlRoot, mode) {
  if (process.env.GITHUB_ACTIONS !== 'true') {
    assert.match(process.cwd(), /\/target\/vfs-pair\/build\.[a-zA-Z0-9]+$/, 'only configure an isolated pair build directory');
  }
  const features = vfsFeatures(mode);
  const expected = (await readFile('.github/stdlib-cache-wvl-revision', 'utf8')).trim();
  assert.match(expected, /^[a-f0-9]{40}$/);
  const {stdout: actual} = await exec('git', ['-C', wvlRoot, 'rev-parse', 'HEAD']);
  assert.equal(actual.trim(), expected, 'checked-out WVL revision mismatch');
  if (process.env.RUBRC_NATIVE_EXIT === '1') {
    const patch = resolve('scripts/ci/wvl_native_exit.patch');
    await exec('git', ['-C', wvlRoot, 'apply', '--check', patch]);
    await exec('git', ['-C', wvlRoot, 'apply', patch]);
  }
  const manifest = await readFile('Cargo.toml', 'utf8');
  assert.ok(!manifest.includes('[patch.crates-io]'), 'refusing to replace an existing dependency override');
  // Cargo validates dependency feature references even when disabled. Keep
  // this forwarding feature out of the normal manifest that uses registry 0.10.
  const vfsManifest = experimentalVfsManifest(await readFile('crates/vfs/Cargo.toml', 'utf8'), lifecycleMode(process.env));
  await writeFile('Cargo.toml', `${manifest}\n[patch.crates-io]\nwasi_virt_layer = { path = ${JSON.stringify(join(resolve(wvlRoot), 'wasi_virt_layer'))} }\n`);
  await writeFile('crates/vfs/Cargo.toml', vfsManifest);
  // The ordinary package's generated JS ABI must not gain a lifecycle import.
  if (drains(lifecycleMode(process.env))) {
    const wit = 'crates/vfs/wit/vfs-host.wit';
    const source = await readFile(wit, 'utf8');
    const marker = '  resource child-process {';
    assert.equal(source.split(marker).length, 2);
    await writeFile(wit, source.replace(marker, `${marker}
    guest-drain: static func(tool: u32, epoch: u32, phase: u32) -> u32;`));
  }
  const args = ['metadata', '--format-version', '1', '--manifest-path', 'crates/vfs/Cargo.toml',
    '--filter-platform', 'wasm32-wasip1-threads', ...features];
  const {stdout, stderr} = await exec('cargo', args, {maxBuffer: 32 * 1024 * 1024, timeout: 300000});
  if (stderr) console.error(stderr);
  validateResolution(JSON.parse(stdout), wvlRoot, mode);
  await mkdir('ci-logs', {recursive: true});
  await writeFile('ci-logs/wvl-resolution.json', stdout);
  console.log(JSON.stringify({wvlRevision: expected, memoryLockMode: mode}));
}

async function packageMetadata(mode) {
  assert.equal(process.env.GITHUB_ACTIONS, 'true');
  vfsFeatures(mode);
  const revision = (await readFile('.github/stdlib-cache-wvl-revision', 'utf8')).trim();
  assert.match(revision, /^[a-f0-9]{40}$/);
  const metadata = {
    sourceSha: process.env.GITHUB_SHA,
    analyzerSha: (await readFile('.github/stdlib-cache-analyzer-revision', 'utf8')).trim(),
    wvlRevision: revision, memoryLockMode: mode.startsWith('batching-') ? 'waiter-aware' : mode,
    coreOptimizationRequested: process.env.VFS_CORE_OPT_LEVEL,
    coreOptimization: process.env.ACTUAL_VFS_CORE_OPT_LEVEL,
    vfsMemoryTelemetry: 1, vfsInitialHeapBytes: Number(process.env.RUBRC_VFS_INITIAL_HEAP_BYTES),
  };
  for (const key of ['sourceSha', 'analyzerSha']) assert.match(metadata[key] ?? '', /^[a-f0-9]{40}$/);
  if (process.env.RUBRC_NATIVE_EXIT === '1') {
    metadata.nativeExitPatchSha256 = createHash('sha256').update(await readFile('scripts/ci/wvl_native_exit.patch')).digest('hex');
  }
  const strong = process.env.RUBRC_OPTIMIZATION_PROFILE === STRONG_PROFILE.name;
  const level = strong ? STRONG_PROFILE.finalCore : 'O1';
  assert.equal(metadata.coreOptimizationRequested, level);
  assert.equal(metadata.coreOptimization, level, `refusing a comparison preview without actual ${level}`);
  assert.equal(metadata.vfsInitialHeapBytes, 536870912);
  if (strong) {
    const bytes = await readFile('ci-logs/optimization-evidence.json');
    const evidence = JSON.parse(bytes);
    assert.deepEqual(evidence.profile, STRONG_PROFILE);
    assert.ok(evidence.acceptedWvlOutputs >= 7 && evidence.optimizerCommands >= 9 && evidence.rustCommands >= 3);
    metadata.optimizationProfile = STRONG_PROFILE;
    metadata.optimizationEvidenceSha256 = createHash('sha256').update(bytes).digest('hex');
    await writeFile('page/dist/__rubrc_optimization_evidence.json', bytes);
  }
  if (mode.startsWith('batching-')) {
    const setting = batchingSetting(mode);
    assert.equal(process.env.WVL_MEMORY_LOCK_BATCHING, setting, 'requested batching environment mismatch');
    const evidence = parseBatchingEvidence(await readFile('ci-logs/build.log', 'utf8'), setting);
    const bytes = Buffer.from(JSON.stringify(evidence));
    metadata.memoryLockBatching = setting;
    metadata.memoryLockBatchingEvidenceSha256 = createHash('sha256').update(bytes).digest('hex');
    await writeFile('ci-logs/memory-lock-batching-evidence.json', bytes);
    await writeFile('page/dist/__rubrc_memory_lock_batching_evidence.json', bytes);
  }
  await writeFile('page/dist/__rubrc_measurement_build.json', JSON.stringify(metadata));
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const [action, ...args] = process.argv.slice(2);
  if (action === 'lifecycle' && args.length === 0) {
    console.log(lifecycleMode(process.env));
  } else if (action === 'features' && args.length === 1) {
    for (const value of vfsFeatures(args[0])) console.log(value);
  } else if (action === 'batching' && args.length === 1) {
    console.log(batchingSetting(args[0]));
  } else if (action === 'gate' && args.length === 2) {
    validateGate((await readFile(args[0], 'utf8')).trim(), JSON.parse(await readFile(args[1], 'utf8')));
  } else if (action === 'configure' && args.length === 2) await configure(...args);
  else if (action === 'package' && args.length === 1) await packageMetadata(args[0]);
  else throw new Error('invalid WVL experiment action/arguments');
}
