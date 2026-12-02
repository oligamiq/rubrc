import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {verifyCoreTransport} from './verify_core_transport.mjs';
import {join} from 'node:path';
import {validateBatchingEvidence} from './wvl_experiment.mjs';

// Deliberately separate from strong-optimization/published-baseline acceptance.
export function validateCoherentPair(off,on){
 for(const [mode,m] of [['off',off],['on',on]]){
  for(const k of ['sourceSha','wvlRevision','analyzerSha'])assert.match(m[k]??'',/^[a-f0-9]{40}$/);
  assert.match(m.decodedSha256??'',/^[a-f0-9]{64}$/);
  assert.equal(m.features,'rustc-worker-entry-reset,mutable-file-clock');
  assert.equal(m.lockMode,'waiter-aware');
  assert.equal(m.batching,mode);
  assert.equal(m.assembly,'dev');
  assert.equal(m.heapBytes,536870912);
  assert.equal(m.finalCoreOptimization,'none');
  validateBatchingEvidence(m.batchingEvidence,mode);
 }
 for(const key of ['sourceSha','wvlRevision','analyzerSha','features','lockMode','assembly','heapBytes','finalCoreOptimization'])assert.equal(off[key],on[key],`paired ${key} mismatch`);
 assert.notEqual(off.decodedSha256,on.decodedSha256,'OFF/ON core identities must differ');
 return {scope:'coherent-clock waiter-aware dev pair; NOT published baseline or release acceptance',off,on};
}
export async function readCoherentPair(root){
 const load=async mode=>{
  const m=JSON.parse(await readFile(join(root,mode,'__coherent_batching_candidate.json'),'utf8'));
  const assets=join(root,mode,'assets');
  const manifests=(await readdir(assets)).filter(name=>/^vfs\.core-.*\.wasm\.br\.json$/.test(name));
  assert.equal(manifests.length,1,'one loader core manifest required');
  const actual=await verifyCoreTransport(join(assets,manifests[0]));
  assert.equal(actual.decodedSha256,m.decodedSha256,'preview metadata differs from actual loader bytes');
  return m;
 };
 return validateCoherentPair(await load('off'),await load('on'));
}
