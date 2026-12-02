import {test} from 'node:test';
import assert from 'node:assert/strict';
import {summarizeCpuSamples} from './semantic_profile_summary.mjs';
const frame=(scriptId='1')=>({scriptId,url:'wasm://test',functionName:'wasm-function[7]',lineNumber:0,columnNumber:42});
const fixture=()=>({nodes:[{id:1,callFrame:frame()},{id:2,callFrame:frame()},{id:3,callFrame:frame('2')}],samples:[1,2,3],timeDeltas:[100,200,50]});
test('aggregate call-tree duplicates but retain distinct script identities',()=>{const r=summarizeCpuSamples(fixture(),1);assert.equal(r.topFrames[0].microseconds,300);assert.deepEqual(r.topFrames[0].nodeIds,[1,2]);assert.equal(r.distinctFrames,2);assert.equal(r.otherMicroseconds,50);assert.equal(r.sampledMicroseconds,350);assert.equal(r.topFrames[0].sampleWeightFraction,300/350);});
test('reject malformed sample metadata rather than silently dropping time',()=>{for(const edit of [r=>r.timeDeltas.pop(),r=>r.samples[0]=999,r=>r.timeDeltas[0]=-1,r=>r.timeDeltas[0]=NaN,r=>r.nodes.push(r.nodes[0])]){const p=fixture();edit(p);assert.throws(()=>summarizeCpuSamples(p));}});
test('empty sample list is explicit and finite',()=>assert.equal(summarizeCpuSamples({nodes:[]}).sampledMicroseconds,0));
