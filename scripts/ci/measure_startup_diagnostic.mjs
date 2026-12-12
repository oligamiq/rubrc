import puppeteer from 'puppeteer';
import {mkdir,realpath,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {startBrowserStaticServer,closeBrowserStaticServer} from '../lsp_browser_static_server.mjs';
import {measureEditorInteractions} from '../startup_interaction_measurement.mjs';
import {memoryHeadroom,requireBrowserHeadroom,monitorBrowserHeadroom} from './browser_memory_guard.mjs';
const [rootArg,outArg]=process.argv.slice(2),out=resolve(outArg);await mkdir(out);
const r={scope:'single frontend diagnostic, not published baseline acceptance',root:await realpath(rootArg),startedAt:new Date().toISOString(),visits:[],errors:[],phases:[],console:[]};let server,browser,stopMemoryMonitor,page,activeVisit;
try{
 r.memoryGuard=process.env.RUBRC_DIAGNOSTIC_MEMORY_GUARD==='1';
 if(r.memoryGuard){r.memorySamples=[await memoryHeadroom()];requireBrowserHeadroom(r.memorySamples[0]);}
 server=await startBrowserStaticServer({rootDirectory:r.root,port:0});browser=await puppeteer.launch({headless:true,protocolTimeout:330000,args:['--no-sandbox']});if(r.memoryGuard)stopMemoryMonitor=monitorBrowserHeadroom(browser,r.memorySamples,message=>r.errors.push(message));r.browser=await browser.version();page=await browser.newPage();await page.setViewport({width:1280,height:900});
 await page.evaluateOnNewDocument(()=>{Object.defineProperty(navigator,'hardwareConcurrency',{get:()=>4});globalThis.__phaseTimings=[];let last;setInterval(()=>{const p=window.__rubrcLspTest?.startup?.phase;if(p&&p!==last){last=p;__phaseTimings.push({phase:p,ms:performance.now()});}},50);});
 page.on('pageerror',e=>r.errors.push(String(e)));page.on('console',m=>{const text=m.text();if(!text.startsWith('[vfs-stall-trace]')&&!text.startsWith('[startup-memory]')&&r.console.length<1500)r.console.push({epochMs:Date.now(),type:m.type(),text});});
 for(const visit of ['cold','reload']){activeVisit=visit;const start=performance.now();await page.goto(`http://127.0.0.1:${server.address().port}/`,{waitUntil:'domcontentloaded',timeout:60000});await page.waitForFunction(()=>['ready','failed'].includes(window.__rubrcLspTest?.startup?.phase),{timeout:300000});const state=await page.evaluate(()=>window.__rubrcLspTest.startup);if(state.phase!=='ready')throw Error(JSON.stringify(state));const readyMs=performance.now()-start;const interaction=await measureEditorInteractions(page,join(out,visit),{freshEvidence:process.env.RUBRC_STARTUP_FRESH_EVIDENCE==='1'});const phases=await page.evaluate(()=>__phaseTimings);r.visits.push({visit,readyMs,endToEndMs:performance.now()-start,state,phases,interaction});if(process.env.RUBRC_PROTOCOL_TRACE_CAPTURE==='1'){const trace=await page.evaluate(()=>globalThis.__rubrcProtocolTrace?.snapshot());if(!trace||trace.dropped||trace.errors)throw Error('missing or incomplete protocol trace');r.visits.at(-1).protocolTrace=trace;r.instrumentedProtocolTrace=true;}await writeFile(join(out,'progress.json'),JSON.stringify(r,null,2));}
 r.status=r.errors.length?'fail':'complete';
}catch(e){
 r.status='fail';r.error=String(e);process.exitCode=1;
 if(page && activeVisit && !page.isClosed()){
  let timer;
  try {
   r.failureSnapshot={visit:activeVisit,...await Promise.race([
    page.evaluate(()=>({state:window.__rubrcLspTest?.startup,phases:globalThis.__phaseTimings})),
    new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('failure snapshot unavailable')),3000);}),
   ])};
  } catch (snapshotError) {r.failureSnapshot={visit:activeVisit,error:String(snapshotError)};}
  finally {clearTimeout(timer);}
 }
}finally{if(stopMemoryMonitor)await stopMemoryMonitor();if(browser)await browser.close();if(server)await closeBrowserStaticServer(server);r.finishedAt=new Date().toISOString();await writeFile(join(out,'result.json'),JSON.stringify(r,null,2)+'\n');}
