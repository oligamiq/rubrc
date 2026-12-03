import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
const script=new URL('./summarize_global_batching_replay.mjs',import.meta.url);
test('compare repeated counts; reject mismatched input coverage or hashes',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'global-batching-audit-'));
 async function fixture(scalar=100){for(const prefix of ['replay','global'])for(const i of [1,2]){
  const acquires=prefix==='replay'?40:30;
  const evidence={enabled:true,scalarAccesses:prefix==='replay'?100:scalar,acquires,elidedAcquires:(prefix==='replay'?100:scalar)-acquires,maxBatchOperators:64};
  await writeFile(join(dir,`${prefix}-${i}.log`),`[wvl-memory-lock-batching] ${JSON.stringify(evidence)}\n1 passed; 0 failed\nExit status: 0\n`);
  await writeFile(join(dir,`${prefix}-${i}.sha256`),`${(prefix==='replay'?'a':'b').repeat(64)} output.wasm\n`);
 }}
 const run=()=>spawnSync(process.execPath,[script.pathname,dir],{encoding:'utf8'});
 await fixture();assert.equal(run().status,0);const r=JSON.parse(await readFile(join(dir,'global-batching-comparison.json')));assert.equal(r.acquiresRemoved,10);assert.equal(r.releaseAcceptance,false);
 await fixture(99);assert.notEqual(run().status,0);
 await fixture();await writeFile(join(dir,'global-2.sha256'),`${'c'.repeat(64)} output.wasm\n`);assert.notEqual(run().status,0);
});
