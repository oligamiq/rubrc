import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {startBrowserStaticServer,closeBrowserStaticServer} from '../lsp_browser_static_server.mjs';
import {replaceAndVerifyEditorSource as edit} from './editor_ui_source.mjs';
import {verifyBundle} from './beta4_inputs.mjs';
import {schedule,stages} from './beta4_report.mjs';
const marker={cold:'B4_COLD',warm:'B4_COLD',edit:'B4_EDIT',fixed:'B4_FIXED'};
const line=c=>c==='metadata'?'cargo metadata --format-version 1 --no-deps':`cargo ${c}`;
export function verifyOutput(version,command,stage,rows){
 assert.equal(rows[0],'/ $ '+line(command));assert.equal(rows.at(-1),'/ $');
 assert.equal(rows.filter(s=>s==='/ $').length,1);
 const text=rows.slice(1,-1).join('\n');
 assert.doesNotMatch(text,/panicked at|RuntimeError:|memory access out of bounds|Reload required|Interrupted/);
 if(command!=='run')assert.doesNotMatch(text,/B4_(COLD|EDIT|FIXED)/);
 if(stage==='error' && command!=='metadata'){
   assert.match(text,/E0308/);assert.doesNotMatch(text,/B4_(COLD|EDIT|FIXED)|Running `target/);
   if(version==='beta4')assert.match(text,/Command exited with status: 101/);
   return;
 }
 assert.doesNotMatch(text,/Command exited with status:|E0308/);
 if(command==='metadata'){
   const json=JSON.parse(rows.slice(1,-1).join(''));
   assert.ok(json.packages?.length && json.workspace_root);
 }else{
   assert.match(text,/Finished\s/);
   if(command==='run')assert.deepEqual(text.match(/B4_(?:COLD|EDIT|FIXED)/g),[marker[stage]]);
 }
}
export function checkChildResult(rows, interrupted){
 assert.equal(rows[0],'/ $ cargo run');
 const marker=interrupted?'B4_SPIN':'NATURAL_EXIT';
 const status=interrupted?'Interrupted':'Command exited with status: 130';
 assert.deepEqual(rows.slice(rows.indexOf(marker)),[marker,status,'/ $']);
 assert.equal(rows.filter(line=>line==='Interrupted'||line.startsWith('Command exited with status:')).length,1);
}
// Browser-side public DOM only. The command must be painted before Enter;
// a previously displayed prompt can therefore never complete the sample.
function observe(){
 const rows=()=>[...document.querySelectorAll('.xterm-rows>div')].map(x=>x.textContent.replaceAll('\u00a0',' ').trimEnd()).filter(Boolean);
 const state=window.__releaseObserver={rows};
 window.addEventListener('keydown',e=>{
   if(!state.command || state.start!==undefined || !e.target.matches('.xterm-helper-textarea'))return;
   if(state.interrupt?!(e.ctrlKey && e.key.toLowerCase()==='c'):e.key!=='Enter')return;
   state.start=performance.now();
 },true);
 const observer=new MutationObserver(()=>{
   if(!state.start || state.end)return;
   const visible=rows();if(visible.at(-1)!=='/ $')return;
   const i=visible.lastIndexOf('/ $ '+state.command);
   if(i<0)return;
   state.end=performance.now();state.output=visible.slice(i);
 });
 observer.observe(document.querySelector('.xterm-rows'),{subtree:true,characterData:true,childList:true});
 return rows();
}
async function typeCommand(page,command,interrupt=false){
 await page.focus('.xterm-helper-textarea');
 await page.keyboard.type(command);
 await page.waitForFunction(cmd=>window.__releaseObserver.rows().at(-1)==='/ $ '+cmd,{timeout:10000},command);
 await page.evaluate((command,interrupt)=>Object.assign(window.__releaseObserver,{command,interrupt,start:undefined,end:undefined,output:undefined}) && null,command,interrupt);
 await page.keyboard.press('Enter');
}
async function result(page,timeout){
 await page.waitForFunction(()=>window.__releaseObserver.end!==undefined,{timeout});
 return page.evaluate(()=>{const {start,end,output}=window.__releaseObserver;return {start,end,output};});
}
// The editor's clipboard roundtrip can precede the debounced VFS write.
// Observe the actual file through the public shell outside the timed interval.
async function prepare(page,source){
 await edit(page,source+'\n');
 const deadline=Date.now()+10000;
 do{
   await typeCommand(page,'cat src/main.rs');
   const {output}=await result(page,10000);
   if(output.slice(1,-1).join('\n')===source)return;
 }while(Date.now()<deadline);
 throw Error('editor changes not visible in the guest workspace');
}
export async function visit({root,archive,core,mode,version,iteration,command,save}){
 const {default:puppeteer}=await import('puppeteer');
 const server=await startBrowserStaticServer({rootDirectory:root,port:0});
 const url=`http://127.0.0.1:${server.address().port}`;
 const row={mode,version,iteration,command,core,samples:[],requests:[],errors:[],console:[],at:new Date().toISOString()};
 let page,browser;
 try{
  browser=await puppeteer.launch({headless:true,protocolTimeout:180000,args:['--no-sandbox','--disable-dev-shm-usage','--disk-cache-size=1048576']});
  row.browser=await browser.version();
  await browser.defaultBrowserContext().overridePermissions(url,['clipboard-read','clipboard-write','clipboard-sanitized-write']);
  page=await browser.newPage();await page.setViewport({width:1500,height:2400});
  page.on('pageerror',e=>row.errors.push(String(e)));
  page.on('console',m=>{const t=m.text();if(m.type()==='error'||/Wasm memory:|RuntimeError|panicked|out of bounds/i.test(t))row.console.push(t.slice(-450));});
  page.on('response',r=>{if(r.status()>=400 || /vfs\.core-.*br\.json/.test(r.url()))row.requests.push([r.status(),r.url()]);});
  // Keep the release files untouched. Supply exactly the recorded target payload to both.
  const session=await page.createCDPSession();
  session.on('Fetch.requestPaused',async ({requestId})=>{
    row.target=true;
    await session.send('Fetch.fulfillRequest',{requestId,responseCode:200,responseHeaders:[
      {name:'Content-Type',value:'application/octet-stream'},
      {name:'Access-Control-Allow-Origin',value:'*'},
      {name:'Cross-Origin-Resource-Policy',value:'cross-origin'}],body:archive.toString('base64')});
  });
  await session.send('Fetch.enable',{patterns:[{urlPattern:'*/v0.2.1/wasm32-wasip1.tar.br'}]});
  await page.goto(`${url}/?memory=${mode}`,{waitUntil:'domcontentloaded',timeout:120000});
  await page.waitForFunction(()=>document.body.innerText.includes("Sysroot 'wasm32-wasip1' loaded successfully")&&!document.querySelector('[data-rust-analyzer-parallelism]')&&[...document.querySelectorAll('button')].some(x=>x.textContent.trim()==='Compile and Run'&&!x.disabled),{timeout:120000});
  row.ready=await page.evaluate(()=>performance.now());
  assert.ok(row.ready<=120000 && row.target);
  assert.ok(await page.evaluate(()=>crossOriginIsolated && typeof window.__rubrcLspTest==='undefined'));
  assert.ok(row.requests.some(([s,u])=>s===200 && u.endsWith(`vfs.core-${mode}-${core}.wasm.br.json`)));
  assert.ok(!row.requests.some(([s,u])=>s>=400||u.includes(`vfs.core-${mode==='single'?'multi':'single'}-`)));
  assert.ok(row.console.some(x=>x.includes(`${mode} (${mode==='single'?1:6} shared)`)&&!x.includes('warning:')));
  const startup=await page.evaluate(observe);assert.equal(startup.at(-1),'/ $');
  if(command==='interrupt'){
    await prepare(page,'fn main(){println!("B4_SPIN");loop{}}');
    await typeCommand(page,'cargo run',true);
    await page.waitForFunction(()=>window.__releaseObserver.rows().includes('B4_SPIN'),{timeout:120000});
    await page.keyboard.down('Control');await page.keyboard.press('KeyC');await page.keyboard.up('Control');
    try{row.interrupt=await result(page,6000);}catch(e){
      if(version!=='beta3'||e.name!=='TimeoutError')throw e;
      const start=await page.evaluate(()=>window.__releaseObserver.start);assert.ok(start);row.interrupt={start,censored:6000};
    }
    if(version==='beta4'){
      checkChildResult(row.interrupt.output,true);
     await typeCommand(page,'echo RESUMED');const next=await result(page,10000);assert.ok(next.output.includes('RESUMED'));row.resumed=true;
     if(process.env.BETA4_MODE==='beta4-preflight'){
       await prepare(page,'fn main(){println!("NATURAL_EXIT");std::process::exit(130);}');
       await typeCommand(page,'cargo run');row.natural=(await result(page,120000)).output;
       checkChildResult(row.natural,false);
     }
    }
  }else for(const stage of stages){
    if(stage!=='warm')await prepare(page,stage==='error'?'fn main(){let _: i32 = "bad";}':`fn main(){println!("${marker[stage]}");}`);
    await typeCommand(page,line(command));
    const sample=await result(page,120000);row.samples.push({stage,...sample});
    verifyOutput(version,command,stage,sample.output);
  }
  assert.deepEqual(row.errors,[]);
  assert.ok(!row.console.some(t=>/RuntimeError|panicked|out of bounds|`cargo metadata` failed/i.test(t)));
  save(row);
 }catch(e){
  row.failed=true;row.error=String(e);row.tail=await page?.evaluate(()=>document.body.innerText.slice(-2500)).catch(()=>null);save(row);throw e;
 }finally{await browser?.close();await closeBrowserStaticServer(server);}
}
export function visitPlan(shard){
 const trials=schedule(shard);
 if(shard===undefined||shard==='run')trials.unshift({iteration:-1,command:'interrupt',order:['beta4','beta3']});
 return trials;
}
if(import.meta.main){
 const [file,mode,out,shard]=process.argv.slice(2);assert.ok(['single','multi'].includes(mode));
 const inputs=verifyBundle(file),dir=path.dirname(path.resolve(file));
 const replay=process.env.BETA4_FIXED_REPLAY==='1';
 if(replay)assert.equal(mode,'multi');
 assert.equal(inputs.beta4.meta.sourceSha,replay?'afc859a4653c9082939cd94e01d8656d26e19d02':process.env.GITHUB_SHA);
 fs.mkdirSync(out);const archive=fs.readFileSync(path.join(dir,'target.vfsbr'));
 const save=row=>fs.appendFileSync(path.join(out,row.command==='interrupt'?'interrupt.jsonl':'events.jsonl'),JSON.stringify(row)+'\n');
 for(const {iteration,command,order} of visitPlan(shard))for(const version of order){
   console.log(new Date().toISOString(),mode,iteration,command,version);
   await visit({root:path.join(dir,version),archive,core:inputs[version].meta.coreSha256ByMode[mode],mode,version,iteration,command,save});
 }
}
