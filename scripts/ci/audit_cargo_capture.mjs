import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {cargoWorkload,inspectCargoEvidence} from './measure_cargo_interactions.mjs';

// Recompute observations from saved terminal/history rather than trusting flags.
export function auditCargoCapture(cargo){
 assert.equal(cargo.status,'pass-observed-interactions');
 assert.equal(cargo.runs.length,4);
 const generation=cargo.environment.runtime.generation;
 return cargo.runs.map((run,index)=>{
  if(run.normalizeDebugPrompt !== undefined){
   assert.equal(typeof run.normalizeDebugPrompt,'boolean','invalid prompt normalization policy');
   assert.equal(run.normalizeDebugPrompt,cargo.configuration.allowDebugPrompt,'prompt policy differs from explicit configuration');
  }
  const expected=cargoWorkload(cargo.configuration.token,index>=2);
  assert.equal(run.sourceSha256,expected.sha256);
  assert.equal(run.marker,expected.marker);
  const saved=cargo.work[index>=2?'edit':'base'];
  assert.equal(createHash('sha256').update(saved.source).digest('hex'),expected.sha256);
  const evidence=inspectCargoEvidence({...run,generation});
  assert.equal(evidence.interactionPassed,true,`raw evidence failed for ${run.name}`);
  assert.deepEqual(run.assertions,evidence.assertions,'saved assertions differ from raw capture');
  assert.equal(run.baselineCount,evidence.baselineCount);
  assert.equal(run.markerAtMs,evidence.markerAtMs);
  assert.equal(run.commandDoneAtMs,evidence.commandDoneAtMs);
  const count=text=>text.split('\n').filter(line=>/^\s*Compiling main v0\.1\.0/.test(line)).length;
  const baselineCompiles=count(run.baseline);
  const maximumCompiles=Math.max(...run.snapshots.map(s=>count(s.text)));
  const observedRecompile=maximumCompiles>baselineCompiles;
  assert.equal(observedRecompile,index===0||index===2,'raw compile/reuse mismatch');
  assert.equal(run.observedRecompile,observedRecompile);
  return {name:run.name,sourceSha256:run.sourceSha256,baselineMarkerCount:evidence.baselineCount,markerAtMs:evidence.markerAtMs,promptAtMs:evidence.commandDoneAtMs,baselineCompiles,maximumCompiles,observedRecompile,exitCode:evidence.exitCode,scope:'recomputed saved DOM/history evidence; not an independent browser run'};
 });
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const [file]=process.argv.slice(2);if(!file)throw Error('usage: audit_cargo_capture.mjs cargo-result.json');
 console.log(JSON.stringify(auditCargoCapture(JSON.parse(await readFile(file,'utf8'))),null,2));
}
