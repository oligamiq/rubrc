import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validateCoherentPair} from './coherent_pair_identity.mjs';
const arm=mode=>({sourceSha:'a'.repeat(40),wvlRevision:'b'.repeat(40),analyzerSha:'c'.repeat(40),decodedSha256:(mode==='off'?'d':'e').repeat(64),features:'rustc-worker-entry-reset,mutable-file-clock',lockMode:'waiter-aware',batching:mode,assembly:'dev',heapBytes:536870912,finalCoreOptimization:'none',batchingEvidence:{enabled:mode==='on',scalarAccesses:10,acquires:mode==='on'?4:10,elidedAcquires:mode==='on'?6:0,maxBatchOperators:64}});
test('accept only matched coherent dev arms with actual lowering evidence',()=>{
 assert.ok(validateCoherentPair(arm('off'),arm('on')));
 for(const patch of [{sourceSha:'f'.repeat(40)},{features:'rustc-worker-entry-reset,workspace-write-mtime'},{lockMode:'baseline'},{assembly:'release'},{heapBytes:1},{finalCoreOptimization:'O3'},{batching:'off'},{decodedSha256:'d'.repeat(64)},{batchingEvidence:{...arm('on').batchingEvidence,elidedAcquires:0}}]){
  assert.throws(()=>validateCoherentPair(arm('off'),{...arm('on'),...patch}));
 }
});
