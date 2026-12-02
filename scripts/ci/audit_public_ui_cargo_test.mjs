import {test} from 'node:test';
import assert from 'node:assert/strict';
import {auditPublicUiCargo} from './audit_public_ui_cargo.mjs';
import {cargoWorkload} from './measure_cargo_interactions.mjs';
function capture(){return {errors:[],promptPolicy:'^/ \\$$',runs:Array.from({length:4},(_,i)=>{const work=cargoWorkload('test',i>=2),baseline='/ $';return {i,status:'observed',exitCode:null,kind:String(i),workload:work,...(i%2===0?{sourceRoundtrip:{source:work.source}}:{}),baseline,baselineCount:0,browserStartMs:100,elapsedMs:10,snapshots:[{atMs:110,text:`/ $ cargo run --target wasm32-wasip1\n${i%2===0?'   Compiling main v0.1.0 (/)\n':''}${work.marker}\n/ $`}]};})};}
test('accept complete four-run UI evidence',()=>assert.equal(auditPublicUiCargo(capture()).status,'pass'));
test('reject stale marker, wrong prompt, altered source, extra compilation and missing run',()=>{
 for(const mutate of [r=>r.runs[0].snapshots[0].atMs=99,r=>r.runs[0].snapshots[0].text=r.runs[0].snapshots[0].text.replace(/\/ \$$/,'/other $'),r=>r.runs[0].sourceRoundtrip.source+='}',r=>r.runs[1].snapshots[0].text+='\n   Compiling main v0.1.0',r=>r.runs.pop()]){const r=capture();mutate(r);assert.throws(()=>auditPublicUiCargo(r));}
});
