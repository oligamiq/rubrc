// Read-only replay of the retained Vite control's *loader*, not editor acceptance.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,writeFile,realpath} from 'node:fs/promises';
import {brotliDecompressSync} from 'node:zlib';
import {join} from 'node:path';
import puppeteer from 'puppeteer';
import {startBrowserStaticServer,closeBrowserStaticServer} from '../lsp_browser_static_server.mjs';
import {memoryHeadroom,requireBrowserHeadroom,monitorBrowserHeadroom} from './browser_memory_guard.mjs';
import {verifyCoreTransport} from './verify_core_transport.mjs';
const [rootArg,output] = process.argv.slice(2);
const root = await realpath(rootArg);
const worker='util_cmd-CdEKCI3U.js';
const original=await readFile(join(root,'assets',worker),'utf8');
const digest=s=>createHash('sha256').update(s).digest('hex');
const source=digest(original);
assert.equal(source,'d4e764f15216e5b11ceb74cdba2b3892da33f0ad3c83d8a12ef54c0d7b4618a9');
const core='68d1d28d62ea6008951bf9c78d9da542a7f5dffe8b15c5fa9887ebcfd4623ef0';
const transport=await verifyCoreTransport(join(root,'assets',`vfs.core-${core}.wasm.br.json`));
assert.equal(transport.decodedSha256,core);
assert.equal(transport.compressedSha256,'559727b260e1842e109d88f8c3832507a3572a054877dbf8b71ae30eecb946c3');
requireBrowserHeadroom(await memoryHeadroom());
const raw=brotliDecompressSync(Buffer.concat(await Promise.all(transport.parts.map(p=>readFile(join(root,'assets',p.file))))));
assert.equal(digest(raw),core);
const report={root,source,transport,scope:'isolated diagnostic; real loader, terminal RPC replaced by resolved promise; no editor or guest; not acceptance',releaseAcceptance:false,startedAt:new Date().toISOString(),sessions:[],memorySamples:[await memoryHeadroom()],errors:[]};
function buildProbe(mode,base){
 let js=original;
 function replace(needle,replacement){assert.equal(js.split(needle).length,2,`ambiguous ${needle}`);js=js.replace(needle,()=>replacement);}
 // A blob worker needs absolute module imports and asset URLs.
 replace('from"./rolldown-runtime-Bh1tDfsg.js"',`from"${base}/assets/rolldown-runtime-Bh1tDfsg.js"`);
 js=js.replaceAll('import.meta.url',JSON.stringify(`${base}/assets/${worker}`));
 replace('let i=new r.SharedObjectRef(n.terminal_id).proxy();','let i=async()=>{};');
 replace('if(c=await a(u),c)','if(c=await a(u),probe.moduleCache=!!c,c)');
 replace('let a=await f(t);i=a.cache;', 'let a=await f(t);probe.parts[t.index]={cache:a.fromCache,bytes:0};i=a.cache;');
 replace('t.chunks.push(r),e.onChunk','probe.parts[t.index].bytes=t.loaded,t.chunks.push(r),e.onChunk');
 replace('catch(e){c(e),r&&await r,await i?.delete(t.url)', 'catch(e){probe.partsError??={part:t.index,error:String(e)},c(e),r&&await r,await i?.delete(t.url)');
 replace('let a=t.slice(i),o=e.decompress(a,1048576);n.enqueue(o.buf),r=o.code,i+=o.input_offset',
   `let a=t.slice(i);try {const result=e.decompress(a,1048576);try{const data=result.buf;r=result.code;i+=result.input_offset;probe.calls++;probe.input+=result.input_offset;const start=probe.output;hashes.push(crypto.subtle.digest('SHA-256',data).then(buf=>({start,size:data.length,sha:Array.from(new Uint8Array(buf),x=>x.toString(16).padStart(2,'0')).join('')})));probe.output+=data.byteLength;probe.last=r;probe.peak=Math.max(probe.peak,Q.memory.buffer.byteLength);n.enqueue(data)}finally{${mode==='free'?'result.free();':''}}}catch(err){probe.decodeError=String(err);throw err}`);
 replace('flush(e){e.terminate()}})};function cr(e)',`flush(ctrl){${mode==='free'?'e.free();':''}ctrl.terminate()}})};function cr(e)`);
 return js+`\nconst hashes=[],probe={parts:[],calls:0,input:0,output:0,peak:0,start:performance.now()};
 qr({ctx:{}},new AbortController().signal).then(module=>{probe.ok=module instanceof WebAssembly.Module},err=>{probe.ok=false;probe.error=String(err)}).finally(async()=>{probe.wallMs=performance.now()-probe.start;probe.hashes=await Promise.all(hashes);postMessage(probe)});`;
}
let browser,stop,server;
try{
 requireBrowserHeadroom(report.memorySamples[0]);
 server=await startBrowserStaticServer({rootDirectory:root,port:0});
 const base=`http://127.0.0.1:${server.address().port}`;
 browser=await puppeteer.launch({headless:true,args:['--no-sandbox'],protocolTimeout:130000});
 report.browser=await browser.version();stop=monitorBrowserHeadroom(browser,report.memorySamples,e=>report.errors.push(e));
 for(const mode of ['baseline','free','free','baseline']){
  const context=await browser.createBrowserContext();
  try{
   const page=await context.newPage();
   const js=buildProbe(mode,base);
   const session={mode,script:digest(js),visits:[]};report.sessions.push(session);
   for(const visit of ['network','cache']){
    await page.goto(`${base}/std-cache.json`,{waitUntil:'load'});
    const outcome=await page.evaluate(async code=>{
      const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
      const worker=new Worker(url,{type:'module'});
      let timer;
      try{return await new Promise(resolve=>{
       worker.onmessage=ev=>resolve(ev.data);
       worker.onerror=ev=>resolve({ok:false,error:`${ev.message} @${ev.lineno}:${ev.colno}`});
       timer=setTimeout(()=>resolve({ok:false,error:'worker timeout'}),100000);
      });}finally{clearTimeout(timer);worker.terminate();URL.revokeObjectURL(url);}
    },js);
    const {hashes=[],...row}=outcome;
    let pos=0;row.bad=[];
    for(const h of hashes){
      assert.equal(h.start,pos);pos+=h.size;
      const expected=digest(raw.subarray(h.start,pos));
      if(expected!==h.sha)row.bad.push({...h,expected});
    }
    row.checked=pos;
    session.visits.push({visit,...row});
    console.log(mode,visit,row.ok,row.error,row.peak,row.checked,'mismatches',row.bad.length);
    await writeFile(output,JSON.stringify(report,null,2)+'\n');
    try{
      assert.ok(row.ok,row.error);assert.equal(row.moduleCache,false);
      assert.deepEqual(row.parts,transport.parts.map(p=>({cache:visit==='cache',bytes:p.size})));
      assert.equal(row.output,transport.decodedSize);assert.equal(row.input,transport.compressedSize);assert.equal(row.last,1);
      assert.equal(pos,raw.length);assert.equal(row.bad.length,0);
    }catch(err){report.errors.push({mode,visit,error:String(err)});}
   }
  }finally{await context.close();}
 }
 assert.deepEqual(report.errors,[]);report.status='complete';
}catch(e){report.status='failed';report.error=String(e);process.exitCode=1;console.error(e);}
finally{if(stop)await stop();if(browser)await browser.close();if(server)await closeBrowserStaticServer(server);report.finishedAt=new Date().toISOString();await writeFile(output,JSON.stringify(report,null,2)+'\n');}
