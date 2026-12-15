import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {validatePatchIdentity} from './audit_impl_index_patch.mjs';

// Pinned clean analyzer, before request-audit and test-only instrumentation.
const expected = {
  production: '08d36d83a4193e73a43a1970602dbec78e1c3c2c4c8f9ae07aae835295ce067e',
  delta: '022dd0b464360b2d545ef1ef6063473cdb7bf539285b5b599ece9bb2364a43f3',
  combined: '73db09c3d472c572667ef5c1d53f92f79be47d06249be6156b2f8b9ba9387e3e',
};

export function validateOwnerPatch(current, prior) {
  const production = validatePatchIdentity(current.production).patchSha256;
  const combined = validatePatchIdentity(current.combined).patchSha256;
  const delta = createHash('sha256').update(current.delta).digest('hex');
  assert.deepEqual({production, delta, combined}, expected, 'unverified analyzer variant');
  if (prior) {
    validateOwnerPatch(prior);
    assert.equal(current.combined.patch, prior.combined.patch);
    assert.equal(current.delta, prior.delta);
  }
  return {status: 'verified-lang-owner-patch', ...expected, continuity: Boolean(prior)};
}

async function load(dir) {
  const read = name => readFile(join(dir, name), 'utf8');
  const base = await read('impl-index-analyzer-base.txt');
  const record = async name => ({base, patch: await read(name+'.patch'), sha: await read(name+'.sha256')});
  return {production: await record('impl-index-candidate'), combined: await record('lang-owner-combined'),
    delta: await read('lang-owner-delta.patch')};
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  assert.ok([3, 4].includes(process.argv.length));
  const prior = process.argv[3] ? await load(process.argv[3]) : undefined;
  console.log(JSON.stringify(validateOwnerPatch(await load(process.argv[2]), prior), null, 2));
}
