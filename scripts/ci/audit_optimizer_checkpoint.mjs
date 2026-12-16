// Read-only independent audit of a downloaded intentional optimizer checkpoint.
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {validateCacheProof,verifyCacheEntry,validateCheckpointIdentity} from './optimizer_checkpoint.mjs';
import {validateCheckpointPhase} from './checkpoint_phase_contract.mjs';
const [logs,cache,source,phase,budgetArg,output,previousPath]=process.argv.slice(2);
assert.match(source,/^[a-f0-9]{40}$/);const budget=Number(budgetArg);assert.ok(Number.isSafeInteger(budget)&&budget>0);
const result=JSON.parse(await readFile(join(logs,'build-phase-result.json'),'utf8'));
const marker=JSON.parse(await readFile(join(logs,'optimizer-checkpoint.json'),'utf8'));
assert.equal((await readFile(join(logs,'build-identity.txt'),'utf8')).split('\n')[0],source,'build source identity mismatch');
assert.equal(result.phase,phase);assert.ok(Number.isSafeInteger(result.status)&&result.status>0&&result.status<=255);assert.deepEqual(result.checkpoint,marker);
assert.equal(marker.schemaVersion,1);assert.match(marker.nextKey,/^[a-f0-9]{64}$/);
assert.equal(marker.phase,phase);assert.equal(marker.misses,budget);assert.equal(marker.budget,budget);
const calls=(await readFile(join(logs,'optimization-invocations.jsonl'),'utf8')).trim().split('\n').map(JSON.parse);
const stopped=calls.at(-1);assert.equal(stopped.tool,'wasm-opt');assert.equal(stopped.status,75);assert.equal(stopped.signal,null);assert.equal(stopped.checkpoint,true);assert.equal(stopped.checkpointKey,marker.nextKey);assert.ok(!stopped.error);
// Legacy markers lack a preimage; retain that limitation explicitly, never invent it.
if(marker.nextIdentity!==undefined)validateCheckpointIdentity(marker.nextIdentity,marker.nextKey,{args:stopped.args,stage:stopped.stage,sourceSha:source,mode:'batching-on',profile:'strong-compatible-v1',binaryenCores:'1'});
const entries=[];
for(const row of calls.slice(0,-1)){
 assert.equal(row.status,0);assert.ok(!row.signal&&!row.error&&!row.checkpoint);assert.ok(['rustc','wasm-opt'].includes(row.tool));
 if(row.tool==='wasm-opt'){
  validateCacheProof(row.cacheProof,{args:row.args,stage:row.stage,sourceSha:source,mode:'batching-on',profile:'strong-compatible-v1',binaryenCores:'1'});
  await verifyCacheEntry(cache,row.cacheProof);
  entries.push({key:row.cacheProof.key,hit:row.cacheProof.hit,stage:row.stage,elapsedMs:row.cacheProof.producer.elapsedMs,outputSha256:row.cacheProof.outputSha256});
 }
}
assert.equal(entries.filter(e=>!e.hit).length,budget);
assert.equal(Boolean(previousPath),phase!=='seed','non-seed audit requires verified prior checkpoint');
const previous=previousPath?JSON.parse(await readFile(previousPath,'utf8')):undefined;
if(previous)assert.equal(previous.sourceSha,source,'prior source mismatch');
validateCheckpointPhase({phase,budget,entries,previous});
const report={status:'verified-checkpoint',sourceSha:source,phase,budget,nextKey:marker.nextKey,nextIdentity:marker.nextIdentity??null,nextIdentityVerified:marker.nextIdentity!==undefined,entries,scope:'successful optimizer output identities and intentional budget stop; NOT final preview or startup acceptance'};
await writeFile(output,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));
