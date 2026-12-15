import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {auditCargoCapture} from './audit_cargo_capture.mjs';
const file=new URL('../../docs/results/cargo-stall-20261129/run-46874643155/evidence/cargo-source-measurements/0-off-cargo/result.json',import.meta.url);
test('new prompt policy must match explicit configuration; legacy captures stay valid',async()=>{
 const c=JSON.parse(await readFile(file,'utf8'));
 assert.equal(auditCargoCapture(c).length,4);
 c.configuration.allowDebugPrompt=false;c.runs[0].normalizeDebugPrompt=true;
 assert.throws(()=>auditCargoCapture(c),/prompt policy differs/);
 c.runs[0].normalizeDebugPrompt='true';
 assert.throws(()=>auditCargoCapture(c),/invalid prompt normalization/);
});
test('retained raw captures reproduce observations and reject tampering',async()=>{
 const original=JSON.parse(await readFile(file,'utf8'));
 assert.equal(auditCargoCapture(original).length,4);
 for(const mutate of [c=>c.runs[0].sourceSha256='wrong',c=>c.runs[0].assertions.freshTerminalMarker=false,c=>c.runs[0].snapshots.forEach(s=>s.text=s.text.replaceAll(c.runs[0].marker,'missing')),c=>c.runs[1].snapshots.forEach(s=>s.text+='\n   Compiling main v0.1.0 (/)'),c=>c.runs[2].history=[]]){
  const c=structuredClone(original);mutate(c);assert.throws(()=>auditCargoCapture(c));
 }
});
