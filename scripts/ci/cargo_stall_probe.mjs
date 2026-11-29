// Diagnostic-only private preview instrumentation. No import function wrapping.
import {readFile,readdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
export function installStallProbe(realm) {
 if(realm.__rubrcStallProbe)return;
 const w=realm.WebAssembly,original={Instance:w.Instance,instantiate:w.instantiate,instantiateStreaming:w.instantiateStreaming};
 const memories=[];let instances=0;
 function remember(imports){for(const ns of Object.values(imports??{}))for(const v of Object.values(ns??{}))if(v instanceof w.Memory&&!memories.includes(v))memories.push(v);instances++;}
 w.Instance=new Proxy(original.Instance,{construct(t,args,n){remember(args[1]);return Reflect.construct(t,args,n);}});
 w.instantiate=function(...args){remember(args[1]);return Reflect.apply(original.instantiate,w,args);};
 if(original.instantiateStreaming)w.instantiateStreaming=function(...args){remember(args[1]);return Reflect.apply(original.instantiateStreaming,w,args);};
 realm.__rubrcStallProbe={snapshot:()=>({instances,memories:memories.map(m=>({bytes:m.buffer.byteLength,shared:m.buffer instanceof SharedArrayBuffer}))}),
 inspectStderr:()=>{
  const m=memories[0];if(!m)throw Error('no memory');const v=new DataView(m.buffer);
  // Exact-core func52 routes stderr to VirtualPipe1120628; func48 proves
  // deque layout capacity,ptr,head,len. Never mutate or drain the pipe.
  const address=1120628,capacity=v.getUint32(address,true),ptr=v.getUint32(address+4,true),head=v.getUint32(address+8,true),length=v.getUint32(address+12,true);
  if(length>capacity||(capacity&&head>=capacity)||ptr+capacity>v.byteLength)throw Error('invalid stderr deque');
  const count=Math.min(length,4096),bytes=new Uint8Array(count);
  for(let i=0;i<count;i++)bytes[i]=v.getUint8(ptr+(head+i)%capacity);
  return {capacity,ptr,head,length,truncated:count<length,text:new TextDecoder().decode(bytes),hex:Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join(''),scope:'exact core child stderr deque; read-only non-atomic snapshot'};
 },
 inspectRustc:(tls,stack)=>{
  // Exact retained core144814... only: rustc base descriptor1121844,
  // read-lock1121964, thread TLS slot848 from func184966 disassembly.
  const m=memories[0];if(!m)throw Error('no imported memory');const v=new DataView(m.buffer);
  const read=(addr)=>{if(!Number.isSafeInteger(addr)||addr<0||addr+4>v.byteLength)throw Error('invalid diagnostic address');return v.getUint32(addr,true);};
  const base=read(1121844),thread=read(base+tls+848),words=(addr,n)=>Array.from({length:n},(_,i)=>read(addr+4*i));
  return {base,tls,stack,readLock:read(1121964),thread,tlsWords:words(base+tls+848,8),threadWords:words(base+thread,12),parkAddress:base+thread+28,parkState:read(base+thread+28),stackWords:words(base+stack,32),scope:'non-atomic diagnostic snapshot; exact retained-core offsets, not a generic ABI'};
 },
 scan:()=>memories.slice(0,1).map(m=>{
  // Bounded diagnostic search; strings may be static, not executed error evidence.
  const b=new Uint8Array(m.buffer),matches=[];const needles=['panicked at','fatal runtime error','thread panicked','failed to spawn','Resource temporarily unavailable'];
  for(const text of needles){const n=new TextEncoder().encode(text);let count=0;
   for(let i=0;i<=b.length-n.length&&count<12;i++){if(b[i]!==n[0])continue;let j=1;while(j<n.length&&b[i+j]===n[j])j++;if(j!==n.length)continue;
    const lo=Math.max(0,i-96),hi=Math.min(b.length,i+384);matches.push({offset:i,needle:text,context:new TextDecoder().decode(b.slice(lo,hi)).replace(/[^\x20-\x7e\n\r\t]/g,'.')});count++;i+=n.length-1;
   }
  }return{bytes:b.length,matches,scope:'raw memory strings; may be static constants, not execution proof'};
 })};
}
export async function instrumentStallPreview(root){
 const source=`;(${installStallProbe.toString()})(globalThis);\n`;
 async function walk(dir){for(const e of await readdir(dir,{withFileTypes:true})){const p=join(dir,e.name);if(e.isDirectory())await walk(p);else if(e.name.endsWith('.js')){const text=await readFile(p,'utf8');await writeFile(p,source+text);}}}
 await walk(root);
}
export async function captureStall(page,browser,{exactCoreState=true}={}){
 const report={scope:'post-timeout debugger diagnostic; not acceptance timing',targets:[]};
 // Puppeteer classifies dedicated worker targets as "other" on some versions.
 // Select by this isolated preview's origin, not an incomplete type whitelist.
 for(const target of browser.targets().filter(t=>t.url().startsWith(new URL(page.url()).origin+'/'))){
  const row={type:target.type(),url:target.url()};report.targets.push(row);let session;
  try{
   session=await target.createCDPSession();await session.send('Debugger.enable');
   // Race handler installed before pause. Always disable debugger even after timeout.
   let timer;const event=new Promise((res,rej)=>{timer=setTimeout(()=>rej(Error('pause timeout')),3000);session.once('Debugger.paused',res);});
   try{const [,paused]=await Promise.all([session.send('Debugger.pause'),event]);
    row.reason=paused.reason;row.frames=paused.callFrames.map(f=>({functionName:f.functionName,url:f.url,location:f.location}));
    row.scopes=[];
    // Tiny fixture verifies JSON globals unwraps wasmvalue objects even in an
    // already optimized frame. Late-enabled locals may correctly be empty.
    for(const frame of paused.callFrames.slice(0,6)){
     const entry={functionName:frame.functionName};row.scopes.push(entry);
     if(!frame.functionName.startsWith('$'))continue;
     try{const response=await session.send('Debugger.evaluateOnCallFrame',{callFrameId:frame.callFrameId,expression:'JSON.stringify({locals:Object.fromEntries(Object.entries(locals).slice(0,80)),globals:Object.fromEntries(Object.entries(globals).slice(0,32))})',returnByValue:true});entry.values=response.result.value?JSON.parse(response.result.value):null;entry.exception=response.exceptionDetails;}catch(e){entry.error=String(e);}
    }
    if(exactCoreState&&paused.callFrames.some(f=>f.functionName.includes('rustc_opt'))){
     const g=row.scopes.find(s=>s.values?.globals)?.values.globals;
     if(g?.$global8?.value!==undefined){
      const response=await session.send('Debugger.evaluateOnCallFrame',{callFrameId:paused.callFrames[0].callFrameId,expression:`JSON.stringify(globalThis.__rubrcStallProbe.inspectRustc(${JSON.stringify(g.$global8.value)},${JSON.stringify(g.$global7?.value??0)}))`,returnByValue:true});row.rustcState=response.result.value?JSON.parse(response.result.value):null;
     }
    }
    if(paused.callFrames.length){const response=await session.send('Debugger.evaluateOnCallFrame',{callFrameId:paused.callFrames[0].callFrameId,expression:'JSON.stringify(globalThis.__rubrcStallProbe?.snapshot()??null)',returnByValue:true});row.probe=response.result.value?JSON.parse(response.result.value):null;}
   }finally{clearTimeout(timer);}
  }catch(e){row.error=String(e);}finally{if(session){await session.send('Debugger.resume').catch(()=>{});await session.send('Debugger.disable').catch(()=>{});await session.detach().catch(()=>{});}}
 }
 // Utility worker is normally idle except servicing messages; scan one shared
 // memory only, not every worker's identical shared buffer.
 const utility=page.workers().find(w=>w.url().includes('util_cmd'));
 if(utility){
  if(exactCoreState)try{report.pendingStderr=await utility.evaluate(()=>globalThis.__rubrcStallProbe?.inspectStderr());}catch(e){report.stderrError=String(e);}
  try{report.memoryStrings=await utility.evaluate(()=>globalThis.__rubrcStallProbe?.scan());}catch(e){report.scanError=String(e);}
 }
 return report;
}
