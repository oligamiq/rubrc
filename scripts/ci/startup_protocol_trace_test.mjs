import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createStartupProtocolTrace} from './startup_protocol_trace.mjs';
test('record request/response and versions without source or diagnostic bodies',()=>{
 const t=createStartupProtocolTrace(()=>10);
 t.record('send',{id:1,method:'textDocument/didOpen',params:{textDocument:{uri:'file:///src/main.rs',version:2,text:'SECRET'}}});
 t.record('receive',{method:'textDocument/publishDiagnostics',params:{uri:'file:///src/main.rs',version:2,diagnostics:[{message:'SECRET'}]}});
 t.record('receive',{id:1,result:{secret:'SECRET'}});
 const r=t.snapshot();assert.equal(r.records.length,3);assert.equal(r.records[0].version,2);assert.equal(r.records[1].diagnosticCount,1);assert.equal(r.records[2].response,true);assert.ok(!JSON.stringify(r).includes('SECRET'));
});
test('bound capture and isolate observer failures',()=>{
 const t=createStartupProtocolTrace(()=>10,1);t.record('send',{id:1});t.record('send',{id:2});assert.equal(t.snapshot().dropped,1);
 const broken=createStartupProtocolTrace(()=>{throw Error('clock');});assert.doesNotThrow(()=>broken.record('send',{id:1}));assert.equal(broken.snapshot().errors,1);
});
