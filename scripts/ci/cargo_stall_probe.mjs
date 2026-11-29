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
export async function captureStall(page,browser){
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
    // Inspect bounded local/module properties to recover wait address and state.
    for(const frame of paused.callFrames.slice(0,6)){
     const entry={functionName:frame.functionName,scopes:[]};row.scopes.push(entry);
     for(const scope of (frame.scopeChain??[]).filter(s=>['local','module'].includes(s.type))){
      if(!scope.object.objectId)continue;
      try{const props=await session.send('Runtime.getProperties',{objectId:scope.object.objectId,ownProperties:true});const values=[];
       for(const p of (props.result??[]).slice(0,80)){
        if(p.value?.objectId){const children=await session.send('Runtime.getProperties',{objectId:p.value.objectId,ownProperties:true});values.push({name:p.name,values:(children.result??[]).slice(0,80).map(c=>({name:c.name,type:c.value?.type,value:c.value?.value,description:c.value?.description}))});}
        else values.push({name:p.name,type:p.value?.type,value:p.value?.value,description:p.value?.description});
       }entry.scopes.push({type:scope.type,values});
      }catch(e){entry.scopes.push({type:scope.type,error:String(e)});}
     }
    }
    if(paused.callFrames.length){const response=await session.send('Debugger.evaluateOnCallFrame',{callFrameId:paused.callFrames[0].callFrameId,expression:'JSON.stringify(globalThis.__rubrcStallProbe?.snapshot()??null)',returnByValue:true});row.probe=response.result.value?JSON.parse(response.result.value):null;}
   }finally{clearTimeout(timer);}
  }catch(e){row.error=String(e);}finally{if(session){await session.send('Debugger.resume').catch(()=>{});await session.send('Debugger.disable').catch(()=>{});await session.detach().catch(()=>{});}}
 }
 // Utility worker is normally idle except servicing messages; scan one shared
 // memory only, not every worker's identical shared buffer.
 const utility=page.workers().find(w=>w.url().includes('util_cmd'));
 if(utility)try{report.memoryStrings=await utility.evaluate(()=>globalThis.__rubrcStallProbe?.scan());}catch(e){report.scanError=String(e);}
 return report;
}
