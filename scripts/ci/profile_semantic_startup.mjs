// Local diagnostic only: profiler overhead excludes these timings from acceptance.
import puppeteer from 'puppeteer';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {memoryHeadroom,requireBrowserHeadroom,monitorBrowserHeadroom} from './browser_memory_guard.mjs';
import {resolve,join} from 'node:path';
import {startBrowserStaticServer,closeBrowserStaticServer} from '../lsp_browser_static_server.mjs';
const [root,outArg]=process.argv.slice(2),out=resolve(outArg);await mkdir(out);
const r={scope:'instrumented semantic-phase CPU profile, NOT timing acceptance',startedAt:new Date().toISOString(),targets:[],errors:[]};let browser,server,stopMemoryMonitor;
try{
 await writeFile(join(out,'profile_semantic_startup.mjs'),await readFile(new URL(import.meta.url)));
 r.memoryGuard=process.env.RUBRC_DIAGNOSTIC_MEMORY_GUARD==='1';
 if(r.memoryGuard){r.memorySamples=[await memoryHeadroom()];requireBrowserHeadroom(r.memorySamples[0]);await writeFile(join(out,'browser_memory_guard.mjs'),await readFile(new URL('browser_memory_guard.mjs',import.meta.url)));}
 server=await startBrowserStaticServer({rootDirectory:resolve(root),port:0});const origin=`http://127.0.0.1:${server.address().port}`;
 browser=await puppeteer.launch({headless:true,protocolTimeout:330000,args:['--no-sandbox']});if(r.memoryGuard)stopMemoryMonitor=monitorBrowserHeadroom(browser,r.memorySamples,message=>r.errors.push({stage:'memory',error:message}));const page=await browser.newPage();await page.setViewport({width:1280,height:900});await page.evaluateOnNewDocument(()=>Object.defineProperty(navigator,'hardwareConcurrency',{get:()=>4}));
 await page.goto(origin,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.__rubrcLspTest?.startup?.phase==='semantic-warming',{timeout:300000,polling:50});r.startState=await page.evaluate(()=>({phase:__rubrcLspTest.startup,ms:performance.now()}));
 const targets=browser.targets().filter(t=>t.url().startsWith(origin));
 const active=await Promise.all(targets.map(async(t,id)=>{try{const session=await t.createCDPSession();await session.send('Profiler.enable');await session.send('Profiler.setSamplingInterval',{interval:10000});await session.send('Profiler.start');return {session,id,url:t.url(),type:t.type()};}catch(e){r.errors.push({stage:'attach',id,error:String(e)});return null;}}));
 await page.waitForFunction(()=>['ready','failed'].includes(window.__rubrcLspTest?.startup?.phase),{timeout:300000});r.endState=await page.evaluate(()=>({phase:__rubrcLspTest.startup,ms:performance.now()}));
 for(const t of active.filter(Boolean)){try{const {profile}=await t.session.send('Profiler.stop');const bytes=JSON.stringify(profile);if(bytes.length>16*1024*1024)throw Error('profile exceeds16MiB');await writeFile(join(out,`worker-${t.id}.cpuprofile`),bytes);const nodes=new Map(profile.nodes.map(n=>[n.id,n.callFrame]));const weights=new Map();for(let i=0;i<(profile.samples??[]).length;i++){const id=profile.samples[i];weights.set(id,(weights.get(id)??0)+(profile.timeDeltas?.[i]??0));}r.targets.push({id:t.id,url:t.url,type:t.type,samples:profile.samples?.length??0,hot:[...weights].sort((a,b)=>b[1]-a[1]).slice(0,30).map(([id,microseconds])=>({id,microseconds,...nodes.get(id)}))});await t.session.detach();}catch(e){r.errors.push({stage:'stop',id:t.id,error:String(e)});}}
 r.status=r.endState.phase.phase==='ready'?'complete':'failed';if(r.status!=='complete')process.exitCode=1;
}catch(e){r.error=String(e);process.exitCode=1;}finally{if(stopMemoryMonitor)await stopMemoryMonitor();if(browser)await browser.close();if(server)await closeBrowserStaticServer(server);r.finishedAt=new Date().toISOString();await writeFile(join(out,'result.json'),JSON.stringify(r,null,2)+'\n');}
