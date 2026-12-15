import{test}from'node:test';import assert from'node:assert/strict';import{createHash}from'node:crypto';import{auditFinishContinuation}from'./audit_finish_continuation.mjs';
import{mkdtemp,mkdir,writeFile,readFile,access}from'node:fs/promises';
import{resolve,join}from'node:path';
import{spawnSync}from'node:child_process';
const hash=x=>createHash('sha256').update(x).digest('hex');
function fixture(){
 const source='c'.repeat(40);
 const invocations=Array.from({length:11},(_,i)=>{const identity={schemaVersion:1,inputSha256:hash(String(i)),programSha256:'b'.repeat(64),args:['-O3','$INPUT','--output','$OUTPUT'],sourceSha:source,mode:'batching-on',profile:'strong-compatible-v1',binaryenCores:'1',stage:'wvl'};return{tool:'wasm-opt',stage:'wvl',status:0,signal:null,args:['-O3','in','--output','out'],cacheProof:{hit:i<10,identity,key:hash(JSON.stringify(identity)),outputSha256:hash('out'+i),producer:{status:0,signal:null,elapsedMs:1,runId:'1',runAttempt:'1',phase:i<10?'component':'finish',stage:'wvl'}}};});
 const previous={status:'verified-checkpoint',sourceSha:source,phase:'component',nextIdentityVerified:true,nextIdentity:invocations[10].cacheProof.identity,nextKey:invocations[10].cacheProof.key,entries:invocations.slice(0,10).map(r=>({key:r.cacheProof.key,stage:r.stage,outputSha256:r.cacheProof.outputSha256}))};return{source,previous,invocations,result:{phase:'finish',status:0}};
}
test('CLI verifies bytes, marks trace-only mode and rejects corrupted cache without report',async()=>{
 const base=resolve('target/finish-audit-fixtures');await mkdir(base,{recursive:true});const d=await mkdtemp(join(base,'case-'));const r=fixture();
 const logs=join(d,'logs'),cache=join(d,'cache');await mkdir(logs);await mkdir(cache);
 await writeFile(join(logs,'build-phase-result.json'),JSON.stringify(r.result));
 await writeFile(join(logs,'optimization-invocations.jsonl'),r.invocations.map(x=>JSON.stringify(x)).join('\n')+'\n');
 const prior=join(d,'prior.json');await writeFile(prior,JSON.stringify(r.previous));
 for(const [i,row]of r.invocations.entries()){
  const p=row.cacheProof,entry=join(cache,p.key);await mkdir(entry);
  await writeFile(join(entry,'output.wasm'),'out'+i);
  await writeFile(join(entry,'manifest.json'),JSON.stringify({schemaVersion:1,key:p.key,identity:p.identity,outputSha256:p.outputSha256,producer:p.producer}));
 }
 const run=(out,withCache=true)=>spawnSync(process.execPath,['scripts/ci/audit_finish_continuation.mjs',logs,prior,r.source,join(d,out),...(withCache?[cache]:[])],{encoding:'utf8'});
 const ok=run('verified.json');assert.equal(ok.status,0,ok.stderr);assert.equal(JSON.parse(await readFile(join(d,'verified.json'),'utf8')).outputBytesVerified,true);
 const trace=run('trace.json',false);assert.equal(trace.status,0,trace.stderr);assert.equal(JSON.parse(await readFile(join(d,'trace.json'),'utf8')).outputBytesVerified,false);
 await writeFile(join(cache,r.invocations[10].cacheProof.key,'output.wasm'),'corrupt');
 const bad=run('rejected.json');assert.notEqual(bad.status,0);assert.match(bad.stderr,/cache output SHA256 mismatch/);await assert.rejects(access(join(d,'rejected.json')));
});
test('accept exact ten-output prefix and component continuation',()=>assert.equal(auditFinishContinuation(fixture()).restoredPrefix,10));
test('reject prefix replacement, missing continuation, changed source and failed finish',()=>{for(const change of [r=>r.invocations[0].cacheProof.hit=false,r=>r.previous.entries[0].outputSha256='0'.repeat(64),r=>r.invocations.pop(),r=>r.source='d'.repeat(40),r=>r.result.status=1,r=>r.previous.nextKey='0'.repeat(64),r=>r.invocations[10].cacheProof.hit=true,r=>r.previous.nextIdentityVerified=false]){const r=fixture();change(r);assert.throws(()=>auditFinishContinuation(r));}});
