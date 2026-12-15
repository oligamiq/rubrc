import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {validateCoherentPair} from './coherent_pair_identity.mjs';
import {auditCargoCapture} from './audit_cargo_capture.mjs';
const names=['initial-compile','unchanged-rerun','edit-rebuild','edited-unchanged-rerun'];
const positive=n=>assert.ok(Number.isFinite(n)&&n>0,'positive completed duration required');
function stats(values){values.forEach(positive);const sorted=[...values].sort((a,b)=>a-b);return {samples:values,medianMs:(sorted[0]+sorted[1])/2,minMs:sorted[0],maxMs:sorted[1]};}
export function summarizeCoherentPair(result){
 assert.equal(result.status,'complete','incomplete experiments are not timing samples');
 const identity=validateCoherentPair(result.pairIdentity?.off,result.pairIdentity?.on);
 assert.deepEqual(result.sessions.map(s=>s.mode),['off','on','on','off'],'require complete ABBA sequence');
 const sessions=result.sessions;
 for(const s of sessions){
  assert.equal(s.browser,sessions[0].browser,'browser mismatch');
  assert.deepEqual(s.viewport,sessions[0].viewport,'viewport mismatch');
  assert.deepEqual(s.errors,[],'page errors observed');assert.ok(!s.error);
  assert.deepEqual(s.visits.map(v=>v.visit),['cold','reload']);
  for(const v of s.visits){positive(v.endToEndMs);positive(v.interaction.completionMs);positive(v.interaction.diagnosticMs);assert.ok(v.interaction.completionCount>0&&v.interaction.diagnostics.length>0);}
  const cargo=s.cargo;assert.equal(cargo.status,'pass-observed-interactions');assert.deepEqual(cargo.errors,[]);
  assert.equal(cargo.environment.hardwareConcurrency,4,'unexpected CPU hint');
  assert.equal(cargo.environment.crossOriginIsolated,true);
  assert.equal(cargo.configuration.target,'wasm32-wasip1');
  assert.equal(cargo.configuration.repeatAfterEdit,true);
  assert.equal(cargo.configuration.requireCachedReruns,true);
  for(const key of ['timeoutMs','setupTimeoutMs','pollMs','allowDebugPrompt','stockManifest'])assert.equal(cargo.configuration[key],sessions[0].cargo.configuration[key],`measurement configuration mismatch: ${key}`);
  assert.deepEqual(cargo.runs.map(r=>r.name),names);
  for(const [i,r] of cargo.runs.entries()){
   assert.equal(r.status,'pass-observed-interaction');assert.ok(!r.error);positive(r.elapsedMs);
   assert.equal(r.vfsSourceAcknowledged,true);
   for(const k of ['freshTerminalMarker','shellPromptAfterMarker','runtimeRunThenIdle','runtimeReadyAndIdle','sameGeneration','noObservedNonzeroExit'])assert.equal(r.assertions[k],true,`missing ${k}`);
   assert.equal(r.observedRecompile,i===0||i===2,'unexpected compile/reuse pattern');
   assert.ok(r.exitCode===null||r.exitCode===0,'nonzero exit');
  }
  for(const [a,b] of [[0,1],[2,3]]){
   assert.equal(cargo.runs[a].modelVersion,cargo.runs[b].modelVersion);
   assert.equal(cargo.runs[a].sourceSha256,cargo.runs[b].sourceSha256);
  }
  assert.ok(cargo.runs[2].modelVersion>cargo.runs[1].modelVersion);
  assert.notEqual(cargo.runs[0].sourceSha256,cargo.runs[2].sourceSha256);
  positive(s.postCargoEditor?.completionMs);positive(s.postCargoEditor?.diagnosticMs);
  assert.ok(s.postCargoEditor.completionCount>0&&s.postCargoEditor.diagnostics.length>0);
 }
 const cargo=names.map((name,i)=>{
  const off=stats(sessions.filter(s=>s.mode==='off').map(s=>s.cargo.runs[i].elapsedMs));
  const on=stats(sessions.filter(s=>s.mode==='on').map(s=>s.cargo.runs[i].elapsedMs));
  return {name,off,on,onOverOffMedian:on.medianMs/off.medianMs};
 });
 return {scope:identity.scope,sourceSha:identity.off.sourceSha,browser:sessions[0].browser,viewport:sessions[0].viewport,cargo,
  editorVisits:sessions.map(s=>({i:s.i,mode:s.mode,visits:s.visits.map(v=>({visit:v.visit,endToEndMs:v.endToEndMs,under30s:v.endToEndMs<=30000})),postCargo:s.postCargoEditor})),
  allVisitsUnder30s:sessions.every(s=>s.visits.every(v=>v.endToEndMs<=30000)),releaseGatePassed:false,
  limitations:['Two samples per arm are descriptive only; no statistical non-inferiority claim.','Dev assembly and diagnostic viewport are not the published baseline.','Successful command exit status may be unavailable; observed interactions are not release certification.','Transport identities were verified by the replay harness, not re-fetched by this offline summary.']};
}
export function auditAndSummarizeCoherentPair(result){
 const summary=summarizeCoherentPair(result);
 const rawCaptureAudits=result.sessions.map(s=>({i:s.i,mode:s.mode,runs:auditCargoCapture(s.cargo)}));
 return {...summary,rawCaptureAudits};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const [file]=process.argv.slice(2);if(!file)throw Error('usage: summarize_coherent_pair.mjs result.json');
 console.log(JSON.stringify(auditAndSummarizeCoherentPair(JSON.parse(await readFile(file,'utf8'))),null,2));
}
