import assert from 'node:assert/strict';

// Checkpoint phases represent cumulative exact outputs, not just any N misses.
export function validateCheckpointPhase({phase, budget, entries, previous}) {
  const contract = {seed: {budget: 8, hits: 0}, lower: {budget: 1, hits: 8}, component: {budget: 1, hits: 9}}[phase];
  assert.ok(contract, 'unknown checkpoint phase');
  assert.equal(budget, contract.budget, 'phase budget mismatch');
  assert.equal(entries.length, contract.hits + contract.budget, 'cumulative optimizer output count mismatch');
  assert.equal(new Set(entries.map(e => e.key)).size, entries.length, 'duplicate optimizer keys');
  for (const [i, entry] of entries.entries()) {
    assert.match(entry.key, /^[a-f0-9]{64}$/);
    assert.equal(entry.hit, i < contract.hits, 'restored prefix or fresh suffix mismatch');
  }
  if (previous) {
    const priorPhase = {lower: 'seed', component: 'lower'}[phase];
    assert.equal(previous.status, 'verified-checkpoint');
    assert.equal(previous.phase, priorPhase, 'unexpected prior checkpoint phase');
    assert.equal(previous.entries.length, contract.hits);
    for (let i = 0; i < contract.hits; i++) {
      for (const key of ['key', 'stage', 'outputSha256']) assert.equal(entries[i][key], previous.entries[i][key], `restored ${key} differs`);
    }
    assert.equal(entries[contract.hits].key, previous.nextKey, 'fresh output was not prior checkpoint continuation');
  }
}
