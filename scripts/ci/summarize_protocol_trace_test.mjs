import {test} from 'node:test';
import assert from 'node:assert/strict';
import {summarizeProtocolTrace} from './summarize_protocol_trace.mjs';
const fixture=()=>({status:'complete',errors:[],instrumentedProtocolTrace:true,visits:['cold','reload'].map(visit=>({visit,phases:[],protocolTrace:{dropped:0,errors:0,records:[
 {atMs:1,direction:'send',id:1,method:'textDocument/inlayHint'},
 {atMs:2,direction:'receive',id:1,method:'workspace/configuration'},
 {atMs:3,direction:'send',id:1,response:true},
 {atMs:4,direction:'send',method:'$/cancelRequest',cancelId:1},
 {atMs:5,direction:'receive',id:1,errorCode:-32801},
 {atMs:6,direction:'receive',id:2,response:true},
 {atMs:7,direction:'send',id:3,method:'textDocument/completion'},
]}}))});
test('pair client IDs independently from server requests and retain cancellation limits',()=>{
 const r=summarizeProtocolTrace(fixture()),v=r.visits[0];assert.equal(v.requests.length,1);assert.equal(v.requests[0].elapsedMs,4);assert.equal(v.requests[0].cancelRequested,true);assert.equal(v.serverRequests.length,1);assert.equal(v.unmatchedResponses.length,1);assert.equal(v.outstanding.length,1);assert.equal(r.releaseAcceptance,false);
});
test('reject dropped, incomplete, duplicate and nonmonotonic traces',()=>{
 for(const edit of [r=>r.visits.pop(),r=>r.visits[0].protocolTrace.dropped=1,r=>r.visits[0].protocolTrace.errors=1,r=>r.visits[0].protocolTrace.records[1]={atMs:2,direction:'send',id:1,method:'again'},r=>r.visits[0].protocolTrace.records[2].atMs=0]){const r=fixture();edit(r);assert.throws(()=>summarizeProtocolTrace(r));}
});
