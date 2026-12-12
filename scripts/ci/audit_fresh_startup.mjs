// Re-measure the unmodified Cargo archive. Keep producer and repeat timings separate.
import assert from 'node:assert/strict';
import {readFile, writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {join} from 'node:path';
import {auditStartupGate} from './audit_startup_gate.mjs';

export function auditFreshStartup(result, identity, binding) {
  assert.equal(identity.status, 'verified');
  assert.match(identity.archiveSha256, /^[0-9a-f]{64}$/);
  assert.equal(binding.status, 'verified-startup-archive-binding');
  assert.equal(binding.archiveSha256, identity.archiveSha256, 'different producer and replay archives');
  assert.equal(result.root, identity.root, 'replay must serve the verified extracted root');
  const {gate, witnesses} = auditFreshVisits(result);
  return {status: 'verified-fresh-startup', archiveSha256: identity.archiveSha256, producer: binding.startup,
    replay: gate, witnesses, releaseAcceptance: false,
    scope: 'Model edit, new publication and new visible marker; model version is not the LSP publication version. Retain all visits including over-budget results.'};
}

// Diagnostics can share the functional checks without claiming archive equivalence.
export function auditFreshVisits(result) {
  assert.equal(result.memoryGuard, true);
  assert.ok(result.memorySamples?.length > 0);
  const gate = auditStartupGate(result);
  const witnesses = result.visits.map(({visit, interaction, state}) => {
    assert.ok(Number.isSafeInteger(state.diagnosticsVersion) && state.diagnosticsVersion >= 1);
    const {before, after} = interaction.fresh ?? {};
    assert.ok(before && after, 'missing fresh publication evidence');
    for (const row of [before, after]) {
      assert.equal(row.uri, 'file:///src/main.rs');
      assert.equal(row.overlay, false, 'overlay present during interaction');
      assert.ok(Number.isSafeInteger(row.version) && row.version >= 1);
      assert.ok(Number.isSafeInteger(row.publications) && row.publications >= 0);
      assert.ok(Array.isArray(row.diagnostics) && row.diagnostics.every(d => typeof d === 'string'));
    }
    assert.equal(before.source, 'fn main() { let _ = std:: }');
    assert.equal(after.source, 'fn main() { let value: u32 = "type error"; }');
    assert.ok(before.version > state.diagnosticsVersion && after.version > before.version, 'stale model version');
    assert.ok(after.publications > before.publications, 'no new main document publication');
    const expected = /expected u32, found &('static )?str/;
    assert.ok(!before.diagnostics.some(d => expected.test(d)), 'type error already present');
    assert.ok(after.diagnostics.some(d => expected.test(d)), 'specific new type error required');
    assert.deepEqual(after.diagnostics, interaction.diagnostics);
    return {visit, versions: [before.version, after.version], publications: [before.publications, after.publications],
      messages: after.diagnostics};
  });
  return {gate, witnesses};
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dir = process.argv[2];
  const read = async file => JSON.parse(await readFile(join(dir, file), 'utf8'));
  const report = auditFreshStartup(await read('startup-recheck/result.json'), await read('candidate-identity.json'), await read('candidate-startup-binding.json'));
  await writeFile(join(dir, 'fresh-startup-audit.json'), JSON.stringify(report, null, 2)+'\n');
  console.log(JSON.stringify(report, null, 2));
}
