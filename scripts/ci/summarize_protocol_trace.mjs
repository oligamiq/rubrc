import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';

export function summarizeProtocolTrace(r) {
 assert.equal(r.status,'complete');assert.deepEqual(r.errors,[]);assert.equal(r.instrumentedProtocolTrace,true);
 assert.deepEqual(r.visits.map(v=>v.visit),['cold','reload']);
 const visits=r.visits.map(v=>{
  const t=v.protocolTrace;assert.equal(t.dropped,0);assert.equal(t.errors,0);
  const pending=new Map(),counts={},requests=[],notifications=[],unmatchedResponses=[],serverRequests=[];let last=-Infinity;
  for(const e of t.records){
   assert.ok(Number.isFinite(e.atMs)&&e.atMs>=0&&e.atMs>=last);last=e.atMs;
   assert.ok(['send','receive'].includes(e.direction));
   const key=`${e.direction}:${e.method??'response'}`;counts[key]=(counts[key]??0)+1;
   if(e.direction==='send'&&e.method&&e.id!==undefined){assert.ok(!pending.has(e.id),'duplicate outstanding request ID');pending.set(e.id,{...e,cancelRequested:false});}
   else if(e.direction==='receive'&&e.id!==undefined&&(e.response||e.errorCode!==undefined)){
    const start=pending.get(e.id);
    if(start){requests.push({id:e.id,method:start.method,startMs:start.atMs,endMs:e.atMs,elapsedMs:e.atMs-start.atMs,errorCode:e.errorCode,cancelRequested:start.cancelRequested});pending.delete(e.id);}
    else unmatchedResponses.push(e);
   }
   else if(e.direction==='receive'&&e.method&&e.id!==undefined)serverRequests.push(e);
   if(e.direction==='send'&&e.method==='$/cancelRequest'&&pending.has(e.cancelId))pending.get(e.cancelId).cancelRequested=true;
   if(['textDocument/didOpen','textDocument/didClose','textDocument/publishDiagnostics','$/cancelRequest'].includes(e.method))notifications.push(e);
  }
  return {visit:v.visit,phases:v.phases,counts,requests,notifications,unmatchedResponses,serverRequests,outstanding:[...pending.values()],scope:'send-enqueue to receive latency includes transport and queuing; cancellation is requested, not proven completed; not CPU time'};
 });
 return {status:'summarized',scope:'instrumented protocol diagnosis only; not startup timing acceptance',releaseAcceptance:false,visits};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [input,output]=process.argv.slice(2),r=JSON.parse(await readFile(input,'utf8'));
 const report=summarizeProtocolTrace(r);await writeFile(output,JSON.stringify(report,null,2)+'\n');
 console.log(report.visits.map(v=>({visit:v.visit,counts:v.counts,slowest:[...v.requests].sort((a,b)=>b.elapsedMs-a.elapsedMs).slice(0,8)})));
}
