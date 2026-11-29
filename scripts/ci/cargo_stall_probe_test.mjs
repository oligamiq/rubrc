import test from 'node:test';
import assert from 'node:assert/strict';
import {installStallProbe,captureStall} from './cargo_stall_probe.mjs';
import {EventEmitter} from 'node:events';
function realm(){return {WebAssembly:{Instance:WebAssembly.Instance,instantiate:WebAssembly.instantiate,instantiateStreaming:WebAssembly.instantiateStreaming,Memory:WebAssembly.Memory}};}
const bytes=Uint8Array.from([0,97,115,109,1,0,0,0]);
test('exact-core stderr probe preserves wrapped deque and rejects invalid layout',async()=>{const r=realm();installStallProbe(r);const memory=new WebAssembly.Memory({initial:32});await r.WebAssembly.instantiate(bytes,{env:{memory}});const v=new DataView(memory.buffer),a=1120628;[8,1200000,6,5].forEach((n,i)=>v.setUint32(a+4*i,n,true));new Uint8Array(memory.buffer,1200000,8).set(new TextEncoder().encode('CDE...AB'));const before=new Uint8Array(memory.buffer).slice();const x=r.__rubrcStallProbe.inspectStderr();assert.equal(x.text,'ABCDE');assert.equal(x.length,5);assert.deepEqual(new Uint8Array(memory.buffer),before);v.setUint32(a+12,9,true);assert.throws(()=>r.__rubrcStallProbe.inspectStderr(),/invalid stderr deque/);});
test('exact-core diagnostic resolves bounded TLS park state without writing',async()=>{const r=realm();installStallProbe(r);const memory=new WebAssembly.Memory({initial:32});const v=new DataView(memory.buffer);v.setUint32(1121844,1200000,true);v.setUint32(1200000+848,2048,true);v.setUint32(1200000+2048+28,0xffffffff,true);await r.WebAssembly.instantiate(bytes,{env:{memory}});const state=r.__rubrcStallProbe.inspectRustc(0,4096);assert.equal(state.parkAddress,1202076);assert.equal(state.parkState,0xffffffff);assert.equal(state.stackWords.length,32);assert.throws(()=>r.__rubrcStallProbe.inspectRustc(-2000000,0),/invalid diagnostic address/);});
test('captures worker stack and disables debugger even when evaluate fails',async()=>{
 class Session extends EventEmitter{commands=[];async send(cmd){this.commands.push(cmd);if(cmd==='Debugger.pause')this.emit('Debugger.paused',{reason:'other',callFrames:[{functionName:'wasm-function[31]',url:'wasm://core',location:{lineNumber:0,columnNumber:128},callFrameId:'f'}]});if(cmd==='Debugger.evaluateOnCallFrame')throw Error('fixture evaluate failure');}async detach(){this.commands.push('detach');}}
 const session=new Session();const target={type:()=> 'other',url:()=> 'http://localhost:123/worker.js',createCDPSession:async()=>session};
 const result=await captureStall({url:()=> 'http://localhost:123/',workers:()=>[]},{targets:()=>[target]});assert.equal(result.targets[0].frames[0].functionName,'wasm-function[31]');assert.match(result.targets[0].error,/fixture evaluate failure/);assert.deepEqual(session.commands.slice(-3),['Debugger.resume','Debugger.disable','detach']);
});
test('rebuilt core never reads retained-core offsets when explicitly disabled',async()=>{
 class Session extends EventEmitter{expressions=[];async send(cmd,arg){if(cmd==='Debugger.pause')this.emit('Debugger.paused',{reason:'other',callFrames:[{functionName:'$rustc_opt',url:'wasm://new-core',location:{lineNumber:0,columnNumber:128},callFrameId:'f'}]});if(cmd==='Debugger.evaluateOnCallFrame'){this.expressions.push(arg.expression);return {result:{value:JSON.stringify({globals:{$global8:{value:123},$global7:{value:456}}})}};}}async detach(){}}
 const session=new Session(),utilityExpressions=[];
 const page={url:()=> 'http://localhost:123/',workers:()=>[{url:()=> 'http://localhost:123/util_cmd.js',evaluate:async fn=>{utilityExpressions.push(fn.toString());return [];}}]};
 const browser={targets:()=>[{type:()=> 'other',url:()=> 'http://localhost:123/worker.js',createCDPSession:async()=>session}]};
 const result=await captureStall(page,browser,{exactCoreState:false});
 assert.equal(result.targets[0].rustcState,undefined);assert.equal(result.pendingStderr,undefined);
 assert.ok(session.expressions.every(x=>!x.includes('inspectRustc')));assert.ok(utilityExpressions.every(x=>!x.includes('inspectStderr')));
 assert.ok(utilityExpressions.some(x=>x.includes('scan')));
});
test('records memory without replacing imports and scans bounded contexts',async()=>{
 const r=realm(),memory=new WebAssembly.Memory({initial:1});const text=new TextEncoder().encode('thread panicked due to sample');new Uint8Array(memory.buffer).set(text,1024);
 installStallProbe(r);const imports={env:{memory}};const instantiated=await r.WebAssembly.instantiate(bytes,imports);assert.ok(instantiated.instance instanceof WebAssembly.Instance);assert.equal(imports.env.memory,memory);
 assert.deepEqual(r.__rubrcStallProbe.snapshot(),{instances:1,memories:[{bytes:65536,shared:false}]});const matches=r.__rubrcStallProbe.scan()[0].matches;assert.equal(matches.length,1);assert.equal(matches[0].offset,1024);
 new r.WebAssembly.Instance(instantiated.module,imports);assert.equal(r.__rubrcStallProbe.snapshot().instances,2);assert.equal(r.__rubrcStallProbe.snapshot().memories.length,1);
 installStallProbe(r);assert.equal(r.__rubrcStallProbe.snapshot().instances,2);
});
test('instantiation failure propagates and search count is capped',async()=>{const r=realm();installStallProbe(r);await assert.rejects(r.WebAssembly.instantiate(Uint8Array.of(0),{}),WebAssembly.CompileError);const memory=new WebAssembly.Memory({initial:1});new Uint8Array(memory.buffer).set(new TextEncoder().encode('panicked at '.repeat(50)));await r.WebAssembly.instantiate(bytes,{env:{memory}});assert.equal(r.__rubrcStallProbe.scan()[0].matches.length,12);});
