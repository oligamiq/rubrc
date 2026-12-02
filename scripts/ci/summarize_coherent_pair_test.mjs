import {test} from 'node:test';
import assert from 'node:assert/strict';
import {summarizeCoherentPair,auditAndSummarizeCoherentPair} from './summarize_coherent_pair.mjs';
import {readFile} from 'node:fs/promises';
const arm=mode=>({sourceSha:'a'.repeat(40),wvlRevision:'b'.repeat(40),analyzerSha:'c'.repeat(40),decodedSha256:(mode==='off'?'d':'e').repeat(64),features:'rustc-worker-entry-reset,mutable-file-clock',lockMode:'waiter-aware',batching:mode,assembly:'dev',heapBytes:536870912,finalCoreOptimization:'none',batchingEvidence:{enabled:mode==='on',scalarAccesses:10,acquires:mode==='on'?4:10,elidedAcquires:mode==='on'?6:0,maxBatchOperators:64}});
const editor=()=>({completionMs:10,diagnosticMs:20,completionCount:3,diagnostics:['expected u32']});
function fixture(){return {status:'complete',pairIdentity:{off:arm('off'),on:arm('on')},sessions:['off','on','on','off'].map((mode,i)=>({i,mode,browser:'unit-fake',viewport:{width:1280,height:12000},errors:[],visits:['cold','reload'].map(visit=>({visit,endToEndMs:40000,interaction:editor()})),postCargoEditor:editor(),cargo:{status:'pass-observed-interactions',errors:[],environment:{hardwareConcurrency:4,crossOriginIsolated:true},configuration:{target:'wasm32-wasip1',repeatAfterEdit:true,requireCachedReruns:true,timeoutMs:180000,setupTimeoutMs:15000,pollMs:100,allowDebugPrompt:true,stockManifest:'unit manifest'},runs:['initial-compile','unchanged-rerun','edit-rebuild','edited-unchanged-rerun'].map((name,j)=>({name,status:'pass-observed-interaction',elapsedMs:(mode==='on'?80:100)+i,observedRecompile:j%2===0,modelVersion:j<2?1:2,sourceSha256:(j<2?'a':'b').repeat(64),exitCode:null,vfsSourceAcknowledged:true,assertions:Object.fromEntries(['freshTerminalMarker','shellPromptAfterMarker','runtimeRunThenIdle','runtimeReadyAndIdle','sameGeneration','noObservedNonzeroExit'].map(k=>[k,true]))}))}}))};}
test('CLI summary path requires raw capture audit, not just pass flags',async()=>{
 assert.throws(()=>auditAndSummarizeCoherentPair(fixture()));
 // Plumbing fixture only: repeated saved captures are NOT a measured pair.
 const raw=JSON.parse(await readFile(new URL('../../docs/results/cargo-stall-20261129/run-46874643155/evidence/cargo-source-measurements/0-off-cargo/result.json',import.meta.url),'utf8'));
 const f=fixture();for(const s of f.sessions)s.cargo=structuredClone(raw);
 assert.equal(auditAndSummarizeCoherentPair(f).rawCaptureAudits.length,4);
 f.sessions[2].cargo.runs[0].snapshots=[];
 assert.throws(()=>auditAndSummarizeCoherentPair(f),/raw evidence failed/);
});

test('summarizes completed ABBA without certifying release',()=>{
 const r=summarizeCoherentPair(fixture());assert.equal(r.cargo[0].off.medianMs,101.5);assert.equal(r.cargo[0].on.medianMs,81.5);assert.equal(r.allVisitsUnder30s,false);assert.equal(r.releaseGatePassed,false);
});
test('rejects incomplete, mismatched or invalid observation evidence',()=>{
 for(const change of [r=>r.sessions[1].cargo.environment.hardwareConcurrency=8,r=>r.sessions[1].cargo.configuration.pollMs=1000,r=>r.sessions[1].cargo.configuration.target='wasm32-wasip1-threads',r=>r.sessions[1].cargo.environment.crossOriginIsolated=false,r=>r.status='fail',r=>r.sessions.pop(),r=>r.sessions[1].mode='off',r=>r.sessions[1].browser='different',r=>r.sessions[1].errors.push('pageerror'),r=>delete r.sessions[1].postCargoEditor,r=>r.sessions[0].cargo.runs[1].elapsedMs=NaN,r=>r.sessions[0].cargo.runs[1].status='fail',r=>r.sessions[0].cargo.runs[1].observedRecompile=true,r=>r.sessions[0].cargo.runs[1].vfsSourceAcknowledged=false,r=>r.sessions[0].cargo.runs[1].sourceSha256='wrong',r=>r.sessions[0].cargo.runs[1].assertions.freshTerminalMarker=false]){
  const f=fixture();change(f);assert.throws(()=>summarizeCoherentPair(f));
 }
});
