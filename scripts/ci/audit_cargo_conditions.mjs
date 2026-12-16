// Require actual matching preparation, not just an identical policy label.
import assert from 'node:assert/strict';
import {readFile, writeFile} from 'node:fs/promises';
import {join, dirname} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {cargoWorkload} from './measure_cargo_interactions.mjs';
import {auditPublicUiCargo} from './audit_public_ui_cargo.mjs';
import {summarizePair} from './summarize_published_cargo_pair.mjs';

export function checkConditions({pair, captures, identity, binding, published, manifest}) {
  assert.equal(identity.status, 'verified');
  assert.equal(binding.status, 'verified-startup-archive-binding');
  assert.match(identity.archiveSha256, /^[0-9a-f]{64}$/);
  assert.equal(binding.archiveSha256, identity.archiveSha256);
  assert.equal(published.status, 'restored');
  assert.equal(manifest.status, 'captured');
  assert.ok(manifest.resources.length > 0);
  assert.deepEqual(published.resources, manifest.resources.map(({url, path, sha256, bytes}) => ({url, path, sha256, bytes})));
  assert.equal(pair.arms.candidate, identity.root);
  assert.equal(pair.arms.published, join(dirname(identity.root), 'public'));
  assert.notEqual(pair.arms.candidate, pair.arms.published);
  assert.deepEqual(pair.order, ['published', 'candidate', 'candidate', 'published']);
  assert.equal(captures.length, 5);
  assert.equal(pair.visits.length, 4);
  const tokens = new Set();
  let previousEnd = Date.parse(pair.startedAt);
  for (const [i, capture] of captures.entries()) {
    const arm = i < 4 ? pair.order[i] : 'candidate';
    assert.equal(capture.root, pair.arms[arm], 'wrong served product');
    assert.match(capture.token, /^[a-f0-9]{12}$/);
    assert.ok(!tokens.has(capture.token), 'reused workload marker');
    tokens.add(capture.token);
    const start = Date.parse(capture.startedAt), end = Date.parse(capture.finishedAt);
    assert.ok(start >= previousEnd && end > start, 'visits overlap or invalid timestamp');
    previousEnd = end;
    if (i < 4) {
      const v = pair.visits[i];
      assert.ok(v.index === i && v.arm === arm && v.code === 0 && v.signal === null, 'invalid child result');
      assert.ok(end <= Date.parse(pair.finishedAt));
    } else assert.ok(start >= Date.parse(pair.finishedAt));
    assert.equal(capture.memoryGuard, true);
    assert.ok(capture.memorySamples?.length > 0);
    assert.equal(capture.hardwareConcurrencyHint, 4);
    assert.deepEqual(capture.viewport, {width:1280,height:900});
    for (const field of ['browser','preparationPolicy','promptPolicy','harnessFiles','memoryGuardSha256']) {
      assert.ok(capture[field]);
      assert.deepEqual(capture[field], captures[0][field]);
    }
    assert.ok(capture.targetAfter.split('\n').includes(`TARGET_READY_${capture.token}`), 'missing fresh target barrier');
    assert.ok(capture.responses.every(r=>r.status<400));
    assert.equal(capture.runs.length, i < 4 ? 2 : 4);
    assert.equal(capture.runCount, capture.runs.length);
    for (const [n, row] of capture.runs.entries()) {
      assert.equal(row.kind, ['initial','unchanged','edited','edited-unchanged'][n]);
      assert.deepEqual(row.workload, cargoWorkload(capture.token,n>=2));
      assert.ok(row.baseline.split('\n').includes(`CAPTURE_READY_${capture.token}_${n}`), 'missing fresh run barrier');
      assert.equal(row.baselineCount, 0);
      // A nominal 1s browser timer can round down to the preceding millisecond.
      if (n % 2 === 0) assert.ok(Number.isFinite(row.preparationQuietMs) && row.preparationQuietMs >= 999, 'missing terminal quiet period');
    }
  }
  return {status:'verified-cargo-conditions', archiveSha256:identity.archiveSha256, publishedResources:published.resources.length,
    uniqueWorkloads:tokens.size, browser:captures[0].browser, releaseAcceptance:false};
}

export async function auditConditions(dir) {
  const load = async name => JSON.parse(await readFile(join(dir,name),'utf8'));
  const pair = await load('cargo-abba/result.json');
  const captures = [];
  for (const folder of ['cargo-abba/1-published','cargo-abba/2-candidate','cargo-abba/3-candidate','cargo-abba/4-published','candidate-four-run']) {
    const capture = await load(folder+'/result.json');
    const harness = ['measure_public_ui_cargo.mjs','editor_ui_source.mjs','measure_cargo_interactions.mjs'];
    assert.deepEqual(capture.harnessFiles.map(f=>f.name), harness);
    for (const name of [...harness, 'browser_memory_guard.mjs']) {
      const bytes = await readFile(join(dir,folder,name));
      assert.ok(bytes.equals(await readFile(new URL(name,import.meta.url))), 'not the expected measurement harness');
      const expected = name === 'browser_memory_guard.mjs' ? capture.memoryGuardSha256 : capture.harnessFiles.find(f=>f.name===name).sha256;
      assert.equal(createHash('sha256').update(bytes).digest('hex'), expected);
    }
    captures.push(capture);
  }
  const manifest = JSON.parse(await readFile(new URL('../../docs/results/release-gates-20261203/public-snapshot.json',import.meta.url),'utf8'));
  const proof=checkConditions({pair,captures,manifest,identity:await load('candidate-identity.json'),
    binding:await load('candidate-startup-binding.json'),published:await load('public-identity.json')});
  const summary = await summarizePair(join(dir,'cargo-abba'));
  const sequence = auditPublicUiCargo(captures[4]);
  return {...proof, comparisons:summary.rows,sequence:sequence.rows,scope:summary.scope};
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const report=await auditConditions(process.argv[2]);
  await writeFile(process.argv[3],JSON.stringify(report,null,2)+'\n');
  console.log(report.status,report.archiveSha256);
}
