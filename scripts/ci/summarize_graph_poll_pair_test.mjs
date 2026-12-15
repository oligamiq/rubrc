import {test} from 'node:test';
import assert from 'node:assert/strict';
import {summarizeGraphPollPair} from './summarize_graph_poll_pair.mjs';
const fixture=()=>['original','fast','fast','original'].map((arm,i)=>({
 root:`/fixture/${arm}`,status:'complete',errors:[],browser:'Chrome/test',memoryGuard:true,memorySamples:[{MemAvailable:7000000}],
 startedAt:new Date(100000+i*100000).toISOString(),finishedAt:new Date(190000+i*100000).toISOString(),
 visits:['cold','reload'].map(visit=>({visit,readyMs:20000,endToEndMs:arm==='fast'?25000:35000,
 state:{phase:'ready',overlayVisible:false,crateGraphReady:true,diagnosticsVersion:1,inlayHintVersion:1},
 interaction:{completionCount:1,completionSample:['alloc::'],diagnostics:['expected u32, found str'],completionMs:1000,diagnosticMs:1000},
 phases:[{phase:'project-activating',ms:10000},{phase:'semantic-warming',ms:15000},{phase:'ready',ms:20000}]}))
}));
test('report separate navigation medians without release claim',()=>{const r=summarizeGraphPollPair(fixture());assert.equal(r.rows[0].fastMedianMs,25000);assert.equal(r.rows[0].originalMedianMs,35000);assert.equal(r.releaseAcceptance,false);assert.equal(r.runs[1].audit.status,'pass');});
test('reject malformed ABBA identity, phase or timing evidence',()=>{
 for(const mutate of [x=>x.pop(),x=>x[3].root='/wrong',x=>x[1].browser='other',x=>x[2].startedAt=x[1].startedAt,x=>x[0].finishedAt='bad',x=>x[0].memoryGuard=false,x=>x[1].root=x[0].root,x=>x[0].visits[0].phases[1].ms=9000,x=>x[0].visits[0].phases.push(x[0].visits[0].phases[0])]){const x=fixture();mutate(x);assert.throws(()=>summarizeGraphPollPair(x));}
});
