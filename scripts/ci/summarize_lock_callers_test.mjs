import{test}from'node:test';import assert from'node:assert/strict';import{summarizeLockCallers}from'./summarize_lock_callers.mjs';
test('aggregate immediate callers across duplicate stack nodes without conflating modules',()=>{
 const frame=(name,url='wasm://a')=>({functionName:name,scriptId:url,url,lineNumber:0,columnNumber:0});
 const p={nodes:[{id:1,callFrame:frame('caller'),children:[2,3]},{id:2,callFrame:frame('lock')},{id:3,callFrame:frame('lock')},{id:4,callFrame:frame('caller','wasm://b'),children:[5]},{id:5,callFrame:frame('lock')},{id:6,callFrame:frame('idle')}],samples:[2,3,5,6],timeDeltas:[10,20,5,65]};
 const r=summarizeLockCallers(p,'lock');assert.equal(r.lockFraction,.35);assert.equal(r.callers.length,2);assert.equal(r.callers[0].sampleWeightUs,30);assert.equal(r.callers[0].samples,2);
 assert.throws(()=>summarizeLockCallers({...p,timeDeltas:[1]},'lock'));
});
