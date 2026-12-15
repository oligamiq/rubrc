import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {parseBatchingEvidence} from './wvl_experiment.mjs';
const dir=process.argv[2],groups={};
for(const prefix of ['replay','global']){
 const rows=[];
 for(const attempt of [1,2]){
  const log=await readFile(join(dir,`${prefix}-${attempt}.log`),'utf8');
  assert.match(log,/1 passed; 0 failed/);assert.match(log,/Exit status: 0/);
  const evidence=parseBatchingEvidence(log,'on');
  const sha256=(await readFile(join(dir,`${prefix}-${attempt}.sha256`),'utf8')).split(/\s+/)[0];assert.match(sha256,/^[a-f0-9]{64}$/);
  rows.push({attempt,evidence,sha256});
 }
 assert.deepEqual(rows[0].evidence,rows[1].evidence);assert.equal(rows[0].sha256,rows[1].sha256);
 groups[prefix]=rows;
}
const base=groups.replay[0].evidence,variant=groups.global[0].evidence;
assert.equal(base.scalarAccesses,variant.scalarAccesses);
assert.ok(variant.acquires<=base.acquires);
const report={status:'verified-static-lowering-comparison',groups,acquiresRemoved:base.acquires-variant.acquires,acquireReductionFraction:1-variant.acquires/base.acquires,scope:'same verified input; each output validated and independently repeated, static lock counts NOT dynamic speedup or concurrency proof',releaseAcceptance:false};
await writeFile(join(dir,'global-batching-comparison.json'),JSON.stringify(report,null,2)+'\n');console.log(report);
