import assert from 'node:assert/strict';
import {readFile,writeFile,realpath} from 'node:fs/promises';
import {join} from 'node:path';
import {auditStartupGate} from './audit_startup_gate.mjs';
const [folder,parent]=process.argv.slice(2);
const sessions=[];
for(const id of ['off','on','channel-b','timer-repeat']){
 const result=JSON.parse(await readFile(join(folder,id,'result.json')));
 assert.equal(result.root,await realpath(join(parent,id==='timer-repeat'?'on':id)));
 assert.throws(()=>auditStartupGate(result),/instrumented bridge/);
 const marks=result.console.filter(x=>x.text.startsWith('[sysroot-bridge] ')).map(x=>JSON.parse(x.text.slice('[sysroot-bridge] '.length)));
 assert.ok(marks.length>0 && marks.length<=4);
 for(const [i,x] of marks.entries()){
  const target=i%2===1;
  assert.equal(x.triple,target?'wasm32-wasip1':'rust-src');
  assert.equal(x.calls,target?1131:60);assert.equal(x.bytes,target?74096640:3887104);
  assert.equal(x.encoded,id==='off'?0:x.calls);assert.equal(x.total,x.bytes);
  assert.equal(Object.values(x.histogram).reduce((n,v)=>n+v,0),x.calls);
  assert.equal(Object.entries(x.histogram).reduce((n,[size,v])=>n+Number(size)*v,0),x.bytes);
  assert.ok(x.elapsedMs>=x.readMs&&x.readMs>=x.maxMs&&x.maxMs>0);
 }
 if(result.status==='complete'){
  assert.equal(marks.length,4);assert.deepEqual(result.errors,[]);
  assert.deepEqual(result.visits.map(v=>v.visit),['cold','reload']);
  for(const {state,interaction} of result.visits){
   assert.equal(state.overlayVisible,false);assert.equal(state.crateGraphReady,true);
   assert.equal(state.inlayHintVersion,state.diagnosticsVersion);
   assert.ok(interaction.completionSample.some(s=>/^(alloc|any|arch|array|collections|env|time)::/.test(s)));
   const {before,after}=interaction.fresh;
   assert.ok(!before.overlay&&!after.overlay&&after.version>before.version&&after.publications>before.publications);
   const match=s=>/expected u32, found &('static )?str/.test(s);
   assert.ok(!before.diagnostics.some(match)&&after.diagnostics.some(match));
  }
 }else assert.equal(result.status,'fail');
 sessions.push({id,status:result.status,error:result.error,startedAt:result.startedAt,finishedAt:result.finishedAt,marks,endToEndMs:result.visits.map(v=>v.endToEndMs)});
}
for(let i=1;i<sessions.length;i++)assert.ok(Date.parse(sessions[i-1].finishedAt)<=Date.parse(sessions[i].startedAt));
await writeFile(join(folder,'dispatch-summary.json'),JSON.stringify({sessions,releaseAcceptance:false,scope:'Instrumented transfer probes only; off failed and does not match the on/channel/timer sequence.'},null,2)+'\n',{flag:'wx'});
console.table(sessions.map(s=>[s.id,s.status,s.marks[1]?.readMs,s.marks[3]?.readMs,...s.endToEndMs]));
