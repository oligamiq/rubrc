import{test}from'node:test';import assert from'node:assert/strict';import{summarizeInclusive}from'./semantic_inclusive_profile.mjs';
const f=(name,script='1')=>({functionName:name,scriptId:script,url:'wasm://test',lineNumber:0,columnNumber:1});
const p={nodes:[{id:1,callFrame:f('recursive'),children:[2]},{id:2,callFrame:f('recursive'),children:[3]},{id:3,callFrame:f('leaf')}],samples:[3],timeDeltas:[10]};
test('recursive ancestors counted once per sample',()=>{const r=summarizeInclusive(p);assert.equal(r.includedSampleMicroseconds,10);assert.equal(r.frames.find(x=>x.functionName==='recursive').sampleMicroseconds,10);});
test('different module identities remain separate',()=>{const q=structuredClone(p);q.nodes[1].callFrame.scriptId='2';assert.equal(summarizeInclusive(q).frames.length,3);});
test('excluded leaf removes whole sample, not only leaf',()=>{const r=summarizeInclusive(p,['leaf']);assert.equal(r.excludedSampleMicroseconds,10);assert.deepEqual(r.frames,[]);});
test('malformed samples or graph fail closed',()=>{for(const q of [{...p,timeDeltas:[]},{...p,samples:[99]},{...p,timeDeltas:[-1]}])assert.throws(()=>summarizeInclusive(q));const q=structuredClone(p);q.nodes[2].children=[1];assert.throws(()=>summarizeInclusive(q));});
