import test from 'node:test';
import assert from 'node:assert/strict';
import {installStallProbe} from './cargo_stall_probe.mjs';
function realm(){return {WebAssembly:{Instance:WebAssembly.Instance,instantiate:WebAssembly.instantiate,instantiateStreaming:WebAssembly.instantiateStreaming,Memory:WebAssembly.Memory}};}
const bytes=Uint8Array.from([0,97,115,109,1,0,0,0]);
test('records memory without replacing imports and scans bounded contexts',async()=>{
 const r=realm(),memory=new WebAssembly.Memory({initial:1});const text=new TextEncoder().encode('thread panicked due to sample');new Uint8Array(memory.buffer).set(text,1024);
 installStallProbe(r);const imports={env:{memory}};const instantiated=await r.WebAssembly.instantiate(bytes,imports);assert.ok(instantiated.instance instanceof WebAssembly.Instance);assert.equal(imports.env.memory,memory);
 assert.deepEqual(r.__rubrcStallProbe.snapshot(),{instances:1,memories:[{bytes:65536,shared:false}]});const matches=r.__rubrcStallProbe.scan()[0].matches;assert.equal(matches.length,1);assert.equal(matches[0].offset,1024);
 new r.WebAssembly.Instance(instantiated.module,imports);assert.equal(r.__rubrcStallProbe.snapshot().instances,2);assert.equal(r.__rubrcStallProbe.snapshot().memories.length,1);
 installStallProbe(r);assert.equal(r.__rubrcStallProbe.snapshot().instances,2);
});
test('instantiation failure propagates and search count is capped',async()=>{const r=realm();installStallProbe(r);await assert.rejects(r.WebAssembly.instantiate(Uint8Array.of(0),{}),WebAssembly.CompileError);const memory=new WebAssembly.Memory({initial:1});new Uint8Array(memory.buffer).set(new TextEncoder().encode('panicked at '.repeat(50)));await r.WebAssembly.instantiate(bytes,{env:{memory}});assert.equal(r.__rubrcStallProbe.scan()[0].matches.length,12);});
