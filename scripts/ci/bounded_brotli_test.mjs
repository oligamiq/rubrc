import test from 'node:test';
import assert from 'node:assert/strict';
import {brotliCompressSync} from 'node:zlib';
import {readFile} from 'node:fs/promises';
import init,{BrotliDecStream,BrotliStreamResultCode as codes} from 'brotli-dec-wasm/web';
import {boundedBrotli} from '../../lib/src/bounded_brotli.ts';

const wasm=await init(await readFile(new URL(import.meta.resolve('brotli-dec-wasm/web/bg.wasm'))));
function input(chunks){return new ReadableStream({start(c){for(const chunk of chunks)c.enqueue(chunk);c.close();}});}
async function decode(chunks,decoder=new BrotliDecStream()){
 const {stream,dispose}=boundedBrotli(decoder,codes);
 try{return Buffer.from(await new Response(input(chunks).pipeThrough(stream)).arrayBuffer());}
 finally{dispose();}
}
test('actual Wasm owns independent output across explicit frees, fragmentation and multiple output buffers',async()=>{
 const raw=Buffer.alloc(8*1024*1024+83);for(let i=0;i<raw.length;i++)raw[i]=(i*33)^(i>>9);
 const packed=brotliCompressSync(raw);
 for(const width of [packed.length,4096,137]){
  const chunks=[];for(let i=0;i<packed.length;i+=width)chunks.push(packed.subarray(i,i+width));
  assert.ok(raw.equals(await decode(chunks)));
 }
 assert.ok(wasm.memory.buffer.byteLength<64*1024*1024);
});
test('real decoder rejects truncated, trailing, concatenated and empty streams',async()=>{
 const packed=brotliCompressSync(Buffer.from('well formed'));
 for(const chunks of [[],[packed.subarray(0,-2)],[packed,packed],[Buffer.concat([packed,packed])]])await assert.rejects(decode(chunks));
 assert.equal((await decode([brotliCompressSync(Buffer.alloc(0))])).length,0);
});
test('free results and decoder exactly once on output, malformed response and throws',async()=>{
 for(const kind of ['success','throw','bad-offset','zero-progress','get-error','bad-code']){
  let results=0,decoders=0;
  const decoder={free(){decoders++;},decompress(){
   if(kind==='throw')throw Error('fixture error');
   return {get buf(){if(kind==='get-error')throw Error('getter error');return new Uint8Array();},
    code:kind==='zero-progress'?codes.NeedsMoreOutput:kind==='bad-code'?42:codes.ResultSuccess,
    input_offset:kind==='bad-offset'?2:kind==='zero-progress'?0:1,free(){results++;}};
  }};
  const operation=decode([new Uint8Array(1)],decoder);
  if(kind==='success')await operation;else await assert.rejects(operation);
  assert.equal(results,kind==='throw'?0:1);assert.equal(decoders,1);
 }
});
test('upstream failure and downstream cancellation can release with no flush',async()=>{
 for(const fail of [true,false]){
  let released=0;
  const {stream,dispose}=boundedBrotli({free(){released++;},decompress(){throw Error('unexpected decode');}},codes);
  try{
   if(fail){const src=new ReadableStream({start(c){c.error(Error('upstream'));}});await assert.rejects(new Response(src.pipeThrough(stream)).arrayBuffer(),/upstream/);}
   else await stream.readable.cancel();
  }finally{dispose();dispose();}
  assert.equal(released,1);
 }
});
