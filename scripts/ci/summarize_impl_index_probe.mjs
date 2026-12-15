import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
export function summarizeImplIndexProbe(text) {
  assert.match(text,/test result: ok\. [1-9]\d* passed; 0 failed;/,'missing passing suite');
  assert.doesNotMatch(text,/test result: FAILED|error: test failed|error\[E\d+\]|panicked at/,'failure evidence present');
  assert.match(text,/test .*restored_impl_index_cache_boundary_probe \.\.\. ok/,'probe not executed');
  const single = pattern => {const matches=[...text.matchAll(pattern)];assert.equal(matches.length,1,'missing or duplicated probe evidence');return matches[0];};
  const inherent=JSON.parse(single(/^\[impl-index-cache-probe\] restored_inherent=(.+)$/gm)[1]);
  const traits=JSON.parse(single(/^\[impl-index-cache-probe\] restored_traits=(.+)$/gm)[1]);
  for(const names of [inherent,traits])assert.ok(Array.isArray(names)&&names.length>0&&names.every(n=>typeof n==='string'));
  const end=single(/^\[impl-index-cache-probe\] indexes_equal=true second_executions=0 snapshot_bytes=(\d+)$/gm);
  assert.ok(Number(end[1])>0);
  const counts=names=>Object.fromEntries([...new Set(names)].sort().map(n=>[n,names.filter(x=>x===n).length]));
  return {status:'verified-native-cache-boundary-probe',scope:'tiny synthetic sysroot fixture, warmed before serialization; NOT browser attribution or speedup',inherent:{executions:inherent.length,queries:counts(inherent)},traits:{executions:traits.length,queries:counts(traits)},indexesEqual:true,secondExecutions:0,snapshotBytes:Number(end[1]),releaseAcceptance:false};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){const r=summarizeImplIndexProbe(await readFile(process.argv[2],'utf8'));await writeFile(process.argv[3],JSON.stringify(r,null,2)+'\n');console.log(r);}
