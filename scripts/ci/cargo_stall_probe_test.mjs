import test from 'node:test';
import assert from 'node:assert/strict';
import {installStallProbe,captureStall} from './cargo_stall_probe.mjs';
import {EventEmitter} from 'node:events';
function realm(){return {WebAssembly:{Instance:WebAssembly.Instance,instantiate:WebAssembly.instantiate,instantiateStreaming:WebAssembly.instantiateStreaming,Memory:WebAssembly.Memory}};}
const bytes=Uint8Array.from([0,97,115,109,1,0,0,0]);
test('exact-core diagnostic resolves bounded TLS park state without writing',async()=>{const r=realm();installStallProbe(r);const memory=new WebAssembly.Memory({initial:32});const v=new DataView(memory.buffer);v.setUint32(1121844,1200000,true);v.setUint32(1200000+848,2048,true);v.setUint32(1200000+2048+28,0xffffffff,true);await r.WebAssembly.instantiate(bytes,{env:{memory}});const state=r.__rubrcStallProbe.inspectRustc(0,4096);assert.equal(state.parkAddress,1202076);assert.equal(state.parkState,0xffffffff);assert.equal(state.stackWords.length,32);assert.throws(()=>r.__rubrcStallProbe.inspectRustc(-2000000,0),/invalid diagnostic address/);});
test('captures worker stack and disables debugger even when evaluate fails',async()=>{
 class Session extends EventEmitter{commands=[];async send(cmd){this.commands.push(cmd);if(cmd==='Debugger.pause')this.emit('Debugger.paused',{reason:'other',callFrames:[{functionName:'wasm-function[31]',url:'wasm://core',location:{lineNumber:0,columnNumber:128},callFrameId:'f'}]});if(cmd==='Debugger.evaluateOnCallFrame')throw Error('fixture evaluate failure');}async detach(){this.commands.push('detach');}}
 const session=new Session();const target={type:()=> 'other',url:()=> 'http://localhost:123/worker.js',createCDPSession:async()=>session};
 const result=await captureStall({url:()=> 'http://localhost:123/',workers:()=>[]},{targets:()=>[target]});assert.equal(result.targets[0].frames[0].functionName,'wasm-function[31]');assert.match(result.targets[0].error,/fixture evaluate failure/);assert.deepEqual(session.commands.slice(-3),['Debugger.resume','Debugger.disable','detach']);
});
test('records memory without replacing imports and scans bounded contexts',async()=>{
 const r=realm(),memory=new WebAssembly.Memory({initial:1});const text=new TextEncoder().encode('thread panicked due to sample');new Uint8Array(memory.buffer).set(text,1024);
 installStallProbe(r);const imports={env:{memory}};const instantiated=await r.WebAssembly.instantiate(bytes,imports);assert.ok(instantiated.instance instanceof WebAssembly.Instance);assert.equal(imports.env.memory,memory);
 assert.deepEqual(r.__rubrcStallProbe.snapshot(),{instances:1,memories:[{bytes:65536,shared:false}]});const matches=r.__rubrcStallProbe.scan()[0].matches;assert.equal(matches.length,1);assert.equal(matches[0].offset,1024);
 new r.WebAssembly.Instance(instantiated.module,imports);assert.equal(r.__rubrcStallProbe.snapshot().instances,2);assert.equal(r.__rubrcStallProbe.snapshot().memories.length,1);
 installStallProbe(r);assert.equal(r.__rubrcStallProbe.snapshot().instances,2);
});
test('instantiation failure propagates and search count is capped',async()=>{const r=realm();installStallProbe(r);await assert.rejects(r.WebAssembly.instantiate(Uint8Array.of(0),{}),WebAssembly.CompileError);const memory=new WebAssembly.Memory({initial:1});new Uint8Array(memory.buffer).set(new TextEncoder().encode('panicked at '.repeat(50)));await r.WebAssembly.instantiate(bytes,{env:{memory}});assert.equal(r.__rubrcStallProbe.scan()[0].matches.length,12);});
