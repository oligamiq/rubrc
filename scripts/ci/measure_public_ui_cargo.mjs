// Common public-UI-only Cargo measurement; no private test API/model access.
import puppeteer from 'puppeteer';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {randomBytes,createHash} from 'node:crypto';
import {cargoWorkload} from './measure_cargo_interactions.mjs';
import {replaceAndVerifyEditorSource} from './editor_ui_source.mjs';
import {readPublicShellSource} from './read_public_shell_source.mjs';
import {memoryHeadroom,requireBrowserHeadroom,monitorBrowserHeadroom} from './browser_memory_guard.mjs';
import {startBrowserStaticServer,closeBrowserStaticServer} from '../lsp_browser_static_server.mjs';
const [target,outArg]=process.argv.slice(2),out=resolve(outArg);await mkdir(out);
const r={scope:'common UI Cargo measurement; source roundtrip + fresh marker + returned prompt; no structured exit code',startedAt:new Date().toISOString(),viewport:{width:1280,height:900},hardwareConcurrencyHint:4,token:randomBytes(6).toString('hex'),runs:[],errors:[],responses:[]};let browser,page,server,stopMemoryMonitor;
r.harnessFiles=[];
for(const name of ['measure_public_ui_cargo.mjs','editor_ui_source.mjs','measure_cargo_interactions.mjs']){const bytes=await readFile(new URL(name,import.meta.url));r.harnessFiles.push({name,sha256:createHash('sha256').update(bytes).digest('hex')});await writeFile(join(out,name),bytes);}
r.runCount=Number(process.env.RUBRC_UI_CARGO_RUNS??4);if(![2,4].includes(r.runCount))throw Error('RUBRC_UI_CARGO_RUNS must be 2 or 4');
r.readSourceAfterFailure=process.env.RUBRC_UI_READ_SOURCE_AFTER_FAILURE==='1';
if(r.readSourceAfterFailure){const bytes=await readFile(new URL('read_public_shell_source.mjs',import.meta.url));await writeFile(join(out,'read_public_shell_source.mjs'),bytes);r.sourceDiagnosticSha256=createHash('sha256').update(bytes).digest('hex');}
r.startedEpochMs=Date.now();
try{
 r.memoryGuard=process.env.RUBRC_DIAGNOSTIC_MEMORY_GUARD==='1';
 if(r.memoryGuard){const bytes=await readFile(new URL('browser_memory_guard.mjs',import.meta.url));r.memoryGuardSha256=createHash('sha256').update(bytes).digest('hex');await writeFile(join(out,'browser_memory_guard.mjs'),bytes);r.memorySamples=[await memoryHeadroom()];requireBrowserHeadroom(r.memorySamples[0]);}
 if(/^https?:/.test(target))r.url=target;else{server=await startBrowserStaticServer({rootDirectory:resolve(target),port:0});r.url=`http://127.0.0.1:${server.address().port}/`;r.root=resolve(target);}
 browser=await puppeteer.launch({headless:true,protocolTimeout:240000,args:['--no-sandbox']});if(r.memoryGuard)stopMemoryMonitor=monitorBrowserHeadroom(browser,r.memorySamples,message=>r.errors.push(message));page=await browser.newPage();await page.setViewport(r.viewport);await page.evaluateOnNewDocument(()=>Object.defineProperty(navigator,'hardwareConcurrency',{get:()=>4}));r.browser=await browser.version();page.on('pageerror',e=>r.errors.push(String(e)));page.on('response',x=>r.responses.push({url:x.url(),status:x.status()}));
 await browser.defaultBrowserContext().overridePermissions(r.url,['clipboard-read','clipboard-write','clipboard-sanitized-write']);
 await page.goto(r.url,{waitUntil:'domcontentloaded',timeout:60000});
 const promptSource='^/[^\\r\\n]* \\$(?: \\[vfs-shell-debug\\] prompt:return tid=ThreadId\\(\\d+\\))?$';r.promptPolicy=promptSource;
 const terminal=()=>page.evaluate(()=>[...document.querySelectorAll('.xterm-rows>div')].map(x=>x.textContent.replace(/\u00a0/g,' ').trimEnd()).join('\n'));
 await page.waitForFunction(()=>[...document.querySelectorAll('.xterm-rows>div')].some(x=>/^\/[^\r\n]* \$(?: |$)/.test(x.textContent.replace(/\u00a0/g,' ').trimEnd())),{timeout:300000});
 // Startup messages may append to the initial prompt without a newline.
 // This only locates the shell; the nonce barrier below still requires a
 // fresh exact standalone prompt before any measurement can begin.
 const click=async label=>{await page.waitForFunction(label=>[...document.querySelectorAll('button')].some(x=>x.textContent.trim()===label&&!x.disabled),{timeout:300000},label);const h=await page.evaluateHandle(label=>[...document.querySelectorAll('button')].find(x=>x.textContent.trim()===label),label);try{await h.asElement().click();}finally{await h.dispose();}};
 const loadBefore=await terminal();r.targetBefore=loadBefore;
 const count=loadBefore.split('\n').filter(x=>x.includes("Sysroot 'wasm32-wasip1' loaded successfully")).length;
 await click('Select target...');await page.waitForSelector('input[placeholder="Search target..."]');await page.type('input[placeholder="Search target..."]','wasm32-wasip1');await click('wasm32-wasip1');
 await page.waitForFunction(()=>document.body.innerText.includes("Sysroot 'wasm32-wasip1' loaded successfully"),{timeout:180000});
 await page.waitForFunction(()=>[...document.querySelectorAll('button')].some(x=>x.textContent.trim()==='Compile and Run'&&!x.disabled),{timeout:300000});
 const barrier=`TARGET_READY_${r.token}`;
 await page.click('.xterm-helper-textarea');await page.keyboard.type(`echo ${barrier}`,{delay:2});await page.keyboard.press('Enter');
 await page.waitForFunction(({barrier,pattern})=>{const lines=[...document.querySelectorAll('.xterm-rows>div')].map(x=>x.textContent.replace(/\u00a0/g,' ').trimEnd());const i=lines.findLastIndex(x=>x===barrier);return i>=0&&lines.slice(i+1).some(x=>new RegExp(pattern).test(x));},{timeout:180000},{barrier,pattern:promptSource});
 r.targetAfter=await terminal();
 // Use only visible UI in both arms; exclude startup activity from Cargo timing.
 await page.waitForFunction(()=>![...document.querySelectorAll('span')].some(x=>x.textContent==='Starting rust-analyzer'),{timeout:300000});
 r.preparationPolicy='target barrier, no visible Starting rust-analyzer overlay, then 1000ms terminal quiet after source changes';
 for(let i=0;i<r.runCount;i++){
  const work=cargoWorkload(r.token,i>=2),row={i,kind:['initial','unchanged','edited','edited-unchanged'][i],workload:work,exitCode:null,snapshots:[]};r.runs.push(row);
  if(i===0||i===2){
   row.sourceRoundtrip=await replaceAndVerifyEditorSource(page,work.source);
   row.preparationQuietMs=await page.evaluate(()=>new Promise((resolve,reject)=>{
    const start=performance.now();let quiet,deadline;const node=document.querySelector('.xterm-rows');
    const finish=()=>{observer.disconnect();clearTimeout(deadline);resolve(performance.now()-start);};
    const observer=new MutationObserver(()=>{clearTimeout(quiet);quiet=setTimeout(finish,1000);});
    observer.observe(node,{subtree:true,childList:true,characterData:true});quiet=setTimeout(finish,1000);
    deadline=setTimeout(()=>{observer.disconnect();clearTimeout(quiet);reject(Error('terminal did not become quiet before measurement'));},30000);
   }));
  }
  // Flush rendered history through the ordinary shell before each timed run.
  // Otherwise an old marker can scroll out while a new one arrives, leaving count=1.
  await page.click('.xterm-helper-textarea');await page.keyboard.type('clear',{delay:1});await page.keyboard.press('Enter');
  await page.waitForFunction(pattern=>{const lines=[...document.querySelectorAll('.xterm-rows>div')].map(x=>x.textContent.replace(/\u00a0/g,' ').trimEnd()).filter(x=>x.trim());return lines.length<=5&&lines.some(x=>new RegExp(pattern).test(x));},{timeout:30000},promptSource);
  await page.keyboard.type(`echo CAPTURE_READY_${r.token}_${i}`,{delay:1});await page.keyboard.press('Enter');
  await page.waitForFunction(({marker,pattern,ready})=>{const lines=[...document.querySelectorAll('.xterm-rows>div')].map(x=>x.textContent.replace(/\u00a0/g,' ').trimEnd());return !lines.some(x=>x.trim()===marker)&&lines.includes(ready)&&new RegExp(pattern).test(lines.filter(x=>x.trim()).at(-1)||'');},{timeout:30000},{marker:work.marker,pattern:promptSource,ready:`CAPTURE_READY_${r.token}_${i}`});
  row.baseline=await terminal();row.baselineCount=row.baseline.split('\n').filter(x=>x.trim()===work.marker).length;
  await page.evaluate(()=>{globalThis.__uiCargoCapture=[];globalThis.__uiCargoCaptureError=null;let last,chars=0;globalThis.__uiCargoObserver=new MutationObserver(()=>{const text=[...document.querySelectorAll('.xterm-rows>div')].map(x=>x.textContent.replace(/\u00a0/g,' ').trimEnd()).join('\n');if(text!==last){last=text;if(__uiCargoCapture.length>=4000||chars+text.length>20000000){__uiCargoCaptureError='DOM capture bound exceeded';__uiCargoObserver.disconnect();return;}chars+=text.length;__uiCargoCapture.push({atMs:performance.now(),text});}});__uiCargoObserver.observe(document.querySelector('.xterm-rows'),{subtree:true,childList:true,characterData:true});});
  await page.waitForFunction(()=>[...document.querySelectorAll('button')].some(x=>x.textContent.trim()==='Compile and Run'&&!x.disabled),{timeout:300000});
  const start=performance.now();row.browserStartMs=await page.evaluate(()=>performance.now());await click('Compile and Run');
  try{await page.waitForFunction(({marker,count,pattern})=>{const lines=[...document.querySelectorAll('.xterm-rows>div')].map(x=>x.textContent.replace(/\u00a0/g,' ').trimEnd());return lines.filter(x=>x.trim()===marker).length>count&&lines.slice(lines.findLastIndex(x=>x.trim()===marker)+1).some(x=>new RegExp(pattern).test(x));},{timeout:180000},{marker:work.marker,count:row.baselineCount,pattern:promptSource});row.status='observed';}catch(e){row.error=String(e);r.failed=true;}
  row.elapsedMs=performance.now()-start;row.snapshots=await page.evaluate(()=>{__uiCargoObserver.disconnect();return __uiCargoCapture;});row.captureError=await page.evaluate(()=>__uiCargoCaptureError);if(row.captureError){row.error=row.captureError;r.failed=true;}row.terminal=await terminal();await writeFile(join(out,'progress.json'),JSON.stringify(r,null,2)+'\n');if(row.error){if(r.readSourceAfterFailure){try{row.sourceAfterFailure=await readPublicShellSource(page,`${r.token}_${i}`,promptSource);}catch(e){row.sourceDiagnosticError=String(e);}}break;}
 }
 await page.screenshot({path:join(out,'cargo.png')});if(r.failed)process.exitCode=1;
}catch(e){r.error=String(e);r.errorStack=e.stack;if(page)r.focusAtFailure=await page.evaluate(()=>({tag:document.activeElement?.tagName,classes:document.activeElement?.className,editors:[...document.querySelectorAll('.monaco-editor textarea,.monaco-editor .native-edit-context')].map(e=>({tag:e.tagName,classes:e.className,readonly:e.hasAttribute('readonly'),hidden:e.getAttribute('aria-hidden')}))})).catch(()=>null);if(e.actualSource!==undefined)r.actualSource=e.actualSource;process.exitCode=1;if(page)r.failureBody=await page.evaluate(()=>document.body.innerText).catch(()=>null);}
finally{if(stopMemoryMonitor)await stopMemoryMonitor();if(browser)await browser.close();if(server)await closeBrowserStaticServer(server);r.finishedAt=new Date().toISOString();await writeFile(join(out,'result.json'),JSON.stringify(r,null,2)+'\n');}
