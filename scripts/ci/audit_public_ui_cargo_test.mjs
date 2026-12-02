import {test} from 'node:test';
import assert from 'node:assert/strict';
import {auditPublicUiCargo} from './audit_public_ui_cargo.mjs';
import {cargoWorkload} from './measure_cargo_interactions.mjs';
function capture(){return {errors:[],promptPolicy:'^/ \\$$',runs:Array.from({length:4},(_,i)=>{const work=cargoWorkload('test',i>=2),baseline='/ $';return {i,status:'observed',exitCode:null,kind:String(i),workload:work,...(i%2===0?{sourceRoundtrip:{source:work.source}}:{}),baseline,baselineCount:0,browserStartMs:100,elapsedMs:10,snapshots:[{atMs:110,text:`/ $ cargo run --target wasm32-wasip1\n${i%2===0?'   Compiling main v0.1.0 (/)\n':''}${work.marker}\n/ $`}]};})};}
test('prefix audit cannot turn failed edits into full acceptance',()=>{
 const r=capture();r.failed=true;r.runs[2].status='failed';r.runs[2].error='stale output';r.runs.pop();
 assert.throws(()=>auditPublicUiCargo(r));
 const result=auditPublicUiCargo(r,{scope:'initial-and-unchanged'});assert.equal(result.fullSequenceAccepted,false);assert.equal(result.rows.length,2);assert.equal(result.excludedRuns[0].error,'stale output');
 r.runs[0].captureError='capture limit';assert.throws(()=>auditPublicUiCargo(r,{scope:'initial-and-unchanged'}));
});
test('accept complete four-run UI evidence',()=>assert.equal(auditPublicUiCargo(capture()).status,'pass'));
test('reject invalid elapsed clocks and reordered snapshots',()=>{
 for(const mutate of [r=>r.runs[0].elapsedMs=-1,r=>r.runs[0].elapsedMs=NaN,r=>r.runs[0].browserStartMs=Infinity,r=>r.runs[0].snapshots.push({atMs:109,text:'/ $'})]){const r=capture();mutate(r);assert.throws(()=>auditPublicUiCargo(r));}
});
test('reject stale marker, wrong prompt, altered source, extra compilation and missing run',()=>{
 for(const mutate of [r=>r.runs[0].snapshots[0].atMs=99,r=>r.runs[0].snapshots[0].text=r.runs[0].snapshots[0].text.replace(/\/ \$$/,'/other $'),r=>r.runs[0].sourceRoundtrip.source+='}',r=>r.runs[1].snapshots[0].text+='\n   Compiling main v0.1.0',r=>r.runs.pop()]){const r=capture();mutate(r);assert.throws(()=>auditPublicUiCargo(r));}
});
