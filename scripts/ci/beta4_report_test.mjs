import test from 'node:test';
import assert from 'node:assert/strict';
import {schedule,replay,summarize} from './beta4_report.mjs';
import * as ui from './beta4_ui.mjs';
test('each command owns 40 alternating pairs, a startup series and five independent conditions',()=>{
  for(const command of ['check','build','run','metadata']){
    const plan=schedule(command);
    assert.equal(plan.length,40);
    const rows=series().filter(row=>row.command===command);
    const data=replay(rows,command);
    assert.equal(data.startup.length,30);
    assert.deepEqual(Object.keys(data),['startup',...['cold','warm','edit','error','fixed'].map(k=>command+':'+k)]);
    assert.equal(data[command+':fixed'].length,30);
    assert.deepEqual(data[command+':fixed'][0],[100,100]);
    assert.throws(()=>replay(rows.slice(0,-2),command));
    assert.throws(()=>replay(rows,command==='check'?'build':'check'));
    assert.throws(()=>replay(rows));
    assert.throws(()=>replay(series(),command));
  }
  for(const invalid of ['','cargo','other',null])assert.throws(()=>schedule(invalid));
});
test('only run owns the two Ctrl+C visits per layout; never replace a failed pair',()=>{
  const commands=['check','build','run','metadata'];
  const trials=commands.flatMap(command=>ui.visitPlan(command));
  assert.equal(trials.length,161);
  assert.deepEqual(trials.filter(row=>row.command==='interrupt'),[{iteration:-1,command:'interrupt',order:['beta4','beta3']}]);
  assert.equal(ui.visitPlan('run')[0].command,'interrupt');
  for(const c of commands)assert.deepEqual(trials.filter(x=>x.command===c),schedule().filter(x=>x.command===c));
  assert.throws(()=>ui.visitPlan('unknown'));
});
function series(){
 const rows=[];
 for(let i=0;i<40;i++)for(const command of ['check','build','run','metadata'])for(const version of (i%2?['beta4','beta3']:['beta3','beta4'])){
   rows.push({mode:'multi',command,version,iteration:i,ready:1200,browser:'Chrome',core:version==='beta3'?'a'.repeat(64):'b'.repeat(64),samples:['cold','warm','edit','error','fixed'].map((stage,j)=>({stage,start:1300+j*500,end:1300+j*500+(i<10?300:100)}))});
 }
 return rows;
}
test('balanced complete trials only, never count pilots',()=>{
 assert.equal(schedule().length,160);const rows=series();
 const data=replay(rows);assert.equal(data['run:error'].length,30);assert.deepEqual(data['run:error'][0],[100,100]);
 assert.equal(data.startup.length,120);
 assert.equal(summarize(data['run:error']).median.beta3,100);
 assert.equal(summarize(Array(30).fill([100,105])).verdict,'investigate');
});
test('exclude missing, repeated, failed, mixed and reordered browser visits',()=>{
 const rows=series();assert.throws(()=>replay(rows.slice(1)));
 for(const change of [{failed:true},{mode:'single'},{iteration:1},{samples:[]},{version:'beta3'},{core:'f'.repeat(64)},{browser:'different'}]){
   const other=rows.slice();other[1]={...other[1],...change};assert.throws(()=>replay(other));
 }
});
