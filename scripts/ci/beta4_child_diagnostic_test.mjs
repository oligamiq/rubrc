import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const url=pathToFileURL(resolve('scripts/ci/beta4_child_diagnostic.mjs'));
const fixture=()=>({
  samples:['cold','warm','edit','error','fixed'].map((stage,i)=>({stage,start:i*100,end:i*100+80})),
  children:[0,1,2,4].map(i=>({runId:i+1,moduleBytes:101,imageBytes:202,deltaBytes:0,
    parent:[1,4,10,11,12,25,54,55,56].map(t=>t+i*100),worker:[1001,1004,1010,1012,1028]})),
});
test('match children to prompts without subtracting worker and parent clocks',async()=>{
  const {measure}=await import(url);
  const rows=measure(fixture());
  assert.deepEqual(rows.map(r=>r.stage),['cold','warm','edit','fixed']);
  assert.deepEqual(rows[3],{stage:'fixed',runId:5,moduleBytes:101,imageBytes:202,deltaBytes:0,
    snapshot:3,upload:6,create:1,post:1,startupAck:15,roundTrip:44,apply:1,cleanup:1,prompt:24,
    materialize:3,instantiate:6,execute:2,delta:16});
});
test('reject missing, duplicated, malformed or cross-command events including stale E0308 output',async()=>{
  const {measure}=await import(url);
  for(const change of [c=>c.pop(),c=>c[1].runId=1,c=>c[0].parent.pop(),c=>c[1].worker.pop(),
    c=>c[0].parent[1]=NaN,c=>c[0].worker[2]=10,c=>c[1].imageBytes=-1,c=>c[3].parent=c[3].parent.map(t=>t-100)]){
    const row=fixture();change(row.children);assert.throws(()=>measure(row));
  }
});
test('diagnostic mode cannot publish a pair or start a formal comparison',()=>{
 const text=readFileSync('.github/workflows/stdlib-cache-ci.yml','utf8');
 const job=id=>text.split(`\n  ${id}:\n`)[1].split(/\n  [a-z]/)[0];
 assert.ok(job('beta4-build').includes("inputs.mode == 'beta4-child'"));
 assert.ok(job('beta4-build').includes("if: inputs.mode != 'beta4-child'\n        with:\n          name: beta4-pair-"));
 assert.ok(!job('beta4-measure').includes('beta4-child'));
 assert.ok(text.includes("inputs.mode != 'beta4-child' && inputs.mode != 'beta4-preflight'"));
});
