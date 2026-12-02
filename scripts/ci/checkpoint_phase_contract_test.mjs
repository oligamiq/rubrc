import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validateCheckpointPhase} from './checkpoint_phase_contract.mjs';
const key=i=>i.toString(16).padStart(64,'0');
const entries=(n,hits)=>Array.from({length:n},(_,i)=>({key:key(i+1),hit:i<hits,stage:i?'wvl':'analyzer',outputSha256:key(i+100)}));
const previous=()=>({status:'verified-checkpoint',phase:'seed',entries:entries(8,0),nextKey:key(9)});
test('accept seed and exact restored lower continuation',()=>{
 validateCheckpointPhase({phase:'seed',budget:8,entries:entries(8,0)});
 validateCheckpointPhase({phase:'lower',budget:1,entries:entries(9,8),previous:previous()});
});
test('reject incomplete prefix, repeated keys, wrong continuation and altered outputs',()=>{
 for(const mutate of [x=>x.entries.pop(),x=>x.entries[0].hit=false,x=>x.entries[8].key=key(1),x=>x.previous.nextKey=key(10),x=>x.entries[0].outputSha256=key(999),x=>x.previous.phase='lower']){
  const x={phase:'lower',budget:1,entries:entries(9,8),previous:previous()};mutate(x);assert.throws(()=>validateCheckpointPhase(x));
 }
});
test('reject unknown phase and wrong miss budget',()=>{
 assert.throws(()=>validateCheckpointPhase({phase:'other',budget:8,entries:entries(8,0)}));
 assert.throws(()=>validateCheckpointPhase({phase:'seed',budget:1,entries:entries(8,0)}));
});
