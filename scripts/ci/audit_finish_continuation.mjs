import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {join} from 'node:path';
import {validateCacheProof,validateCheckpointIdentity,verifyCacheEntry} from './optimizer_checkpoint.mjs';
export function auditFinishContinuation({previous,source,invocations,result}) {
 assert.match(source,/^[a-f0-9]{40}$/);
 assert.equal(previous.sourceSha,source);
 assert.equal(previous.status,'verified-checkpoint');
 assert.equal(previous.phase,'component');
 assert.equal(previous.entries.length,10);
 assert.equal(previous.nextIdentityVerified,true);
 assert.equal(result.phase,'finish');assert.equal(result.status,0);assert.ok(!result.checkpoint);
 validateCheckpointIdentity(previous.nextIdentity,previous.nextKey,{sourceSha:source,mode:'batching-on',profile:'strong-compatible-v1',binaryenCores:'1',stage:previous.nextIdentity.stage});
 for(const row of invocations){assert.equal(row.status,0);assert.ok(!row.signal&&!row.error&&!row.checkpoint);assert.ok(['rustc','wasm-opt'].includes(row.tool));}
 const rows=invocations.filter(r=>r.tool==='wasm-opt');
 assert.ok(rows.length>10,'finish must continue beyond component checkpoint');
 for(const row of rows)validateCacheProof(row.cacheProof,{args:row.args,stage:row.stage,sourceSha:source,mode:'batching-on',profile:'strong-compatible-v1',binaryenCores:'1'});
 assert.equal(new Set(rows.map(r=>r.cacheProof.key)).size,rows.length,'duplicate optimizer keys');
 for(let i=0;i<10;i++){
  assert.equal(rows[i].cacheProof.hit,true,'component prefix must be restored');
  for(const field of ['key','outputSha256'])assert.equal(rows[i].cacheProof[field],previous.entries[i][field],`restored ${field} differs`);
  assert.equal(rows[i].stage,previous.entries[i].stage);
 }
 assert.equal(rows[10].cacheProof.hit,false,'next continuation must be fresh');
 assert.equal(rows[10].cacheProof.key,previous.nextKey,'finish is not component continuation');
 return {status:'verified-finish-continuation',sourceSha:source,restoredPrefix:10,nextKey:previous.nextKey,optimizerOutputs:rows.length,scope:'trace and prior report continuity only; output bytes require separate cache verification; NOT startup or Cargo acceptance'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [logs,prior,source,out,cache]=process.argv.slice(2);
 const invocations=(await readFile(join(logs,'optimization-invocations.jsonl'),'utf8')).trim().split('\n').map(JSON.parse);
 const report=auditFinishContinuation({previous:JSON.parse(await readFile(prior,'utf8')),source,result:JSON.parse(await readFile(join(logs,'build-phase-result.json'),'utf8')),invocations});
 if(cache){
  for(const row of invocations.filter(r=>r.tool==='wasm-opt'))await verifyCacheEntry(cache,row.cacheProof);
  report.outputBytesVerified=true;
  report.scope='exact continuation and all optimizer cache output bytes verified; NOT startup or Cargo acceptance';
 }else report.outputBytesVerified=false;
 await writeFile(out,JSON.stringify(report,null,2)+'\n');console.log(report);
}
