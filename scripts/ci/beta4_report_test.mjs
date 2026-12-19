import test from 'node:test';
import assert from 'node:assert/strict';
import {schedule,replay,summarize} from './beta4_report.mjs';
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
