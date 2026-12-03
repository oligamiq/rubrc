import assert from 'node:assert/strict';
import{readFile,writeFile}from'node:fs/promises';
import{pathToFileURL}from'node:url';
export function auditInherentPersistence(text,{requireInvalidation=true}={}){
 assert.doesNotMatch(text,/test result: FAILED|panicked at|error\[E\d+\]|error: test failed/);
 const unique=(pattern)=>{const rows=[...text.matchAll(pattern)];assert.equal(rows.length,1,'missing or duplicate evidence');return rows[0];};
 const suite=unique(/^test result: ok\. (\d+) passed; 0 failed; 0 ignored;.*$/gm);
 assert.ok(Number(suite[1])>=(requireInvalidation?6:5));
 unique(/^test .*restored_impl_index_cache_boundary_probe \.\.\. ok$/gm);
 const inherent=JSON.parse(unique(/^\[inherent-persistence-prototype\] restored_inherent=(.*)$/gm)[1]);
 const traits=JSON.parse(unique(/^\[inherent-persistence-prototype\] restored_traits=(.*)$/gm)[1]);
 assert.deepEqual(inherent,[]);assert.ok(Array.isArray(traits)&&traits.length>0&&traits.every(x=>typeof x==='string'));
 const bytes=Number(unique(/^\[inherent-persistence-prototype\] indexes_equal=true second_executions=0 snapshot_bytes=(\d+)$/gm)[1]);assert.ok(bytes>0);
 if(requireInvalidation){
  unique(/^test .*persisted_inherent_index_invalidates_after_source_change \.\.\. ok$/gm);
  unique(/^\[inherent-persistence-invalidation\] revision_validation=true$/gm);
  unique(/^\[inherent-persistence-invalidation\] changed_index=true recomputations=1 reverted_index_equal=true$/gm);
 }
 return{status:'verified-native-inherent-persistence',scope:'ADT-only synthetic fixture; no real-sysroot coverage or browser timing',passed:Number(suite[1]),inherentExecutions:0,traitExecutions:traits.length,indexesEqual:true,snapshotBytes:bytes,invalidationVerified:requireInvalidation,releaseAcceptance:false};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){const r=auditInherentPersistence(await readFile(process.argv[2],'utf8'));await writeFile(process.argv[3],JSON.stringify(r,null,2)+'\n');console.log(r);}
