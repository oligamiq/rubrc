import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {validateOwnerPatch} from './audit_lang_owner_patch.mjs';

const read = path => readFileSync(new URL('../../docs/results/release-gates-20261203/'+path, import.meta.url), 'utf8');
const record = patch => ({base:'07e8d30e340e504655ebace245a8df17f7f91fbf', patch,
  sha:createHash('sha256').update(patch).digest('hex')+'  ci-logs/candidate.patch'});
const proof = {
  production: record(read('lang-item-probe-48822424198/production.patch')),
  delta: read('lang-owner-delta-round63.patch'),
  combined: record(read('lang-owner-round62-reference/impl-index-candidate.patch')),
};

test('accept pinned owner delta and clean patch across phases', () => {
  assert.equal(validateOwnerPatch(proof).continuity, false);
  assert.equal(validateOwnerPatch(proof, proof).continuity, true);
});
test('reject alternate or stale proposals even with matching self-reported hashes', () => {
  for (const changed of [
    {production: proof.combined}, {delta: proof.delta+'\n'}, {combined: proof.production},
    {combined: record(read('lang-item-probe-48822424198/lang-item-candidate.patch'))},
    {combined: record(proof.combined.patch+'+pub fn cache_probe() {}\n')},
    {combined: {...proof.combined, base: 'a'.repeat(40)}},
    {combined: {...proof.combined, sha: proof.production.sha}},
  ]) {
    assert.throws(() => validateOwnerPatch({...proof, ...changed}));
    assert.throws(() => validateOwnerPatch(proof, {...proof, ...changed}));
  }
});
