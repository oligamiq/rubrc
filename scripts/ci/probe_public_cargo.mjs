import puppeteer from 'puppeteer';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {cargoWorkload} from './measure_cargo_interactions.mjs';
import {replaceAndVerifyEditorSource} from './editor_ui_source.mjs';
const out=resolve(process.argv[2]);await mkdir(out,{recursive:true});
const r={scope:'public UI exploratory Cargo only; no nonregression claim',url:'https://rubrc.pages.dev/',startedAt:new Date().toISOString(),runs:[],errors:[]};let browser,page;
try{
 browser=await puppeteer.launch({headless:true,protocolTimeout:240000,args:['--no-sandbox']});page=await browser.newPage();await page.setViewport({width:1280,height:900});await page.evaluateOnNewDocument(()=>Object.defineProperty(navigator,'hardwareConcurrency',{get:()=>4}));r.browser=await browser.version();page.on('pageerror',e=>r.errors.push(String(e)));
 await browser.defaultBrowserContext().overridePermissions(r.url,['clipboard-read','clipboard-write','clipboard-sanitized-write']);
 await page.goto(r.url,{waitUntil:'domcontentloaded',timeout:60000});
 await page.waitForFunction(()=>[...document.querySelectorAll('.xterm-rows>div')].some(x=>/^\/.* \$\s*$/.test(x.textContent.replace(/\u00a0/g,' '))),{timeout:180000});
 const work=cargoWorkload('public_probe');r.workload=work;
 r.sourceRoundtrip=await replaceAndVerifyEditorSource(page,work.source);
 r.editorAfterInput=await page.evaluate(()=>[...document.querySelectorAll('.monaco-editor .view-line')].map(x=>x.textContent.replace(/\u00a0/g,' ')).join('\n'));
 const click=async label=>{const h=await page.evaluateHandle(label=>[...document.querySelectorAll('button')].find(x=>x.textContent.trim()===label),label);try{if(!h.asElement())throw Error('button missing: '+label);await h.asElement().click();}finally{await h.dispose();}};
 await click('Select target...');await page.waitForSelector('input[placeholder="Search target..."]');await page.type('input[placeholder="Search target..."]','wasm32-wasip1');await click('wasm32-wasip1');
 const terminal=()=>page.evaluate(()=>[...document.querySelectorAll('.xterm-rows>div')].map(x=>x.textContent.replace(/\u00a0/g,' ')).join('\n'));
 for(let i=0;i<2;i++){
  const baseline=await terminal(),baselineCount=baseline.split('\n').filter(x=>x.trim()===work.marker).length;
  const row={i,baseline,baselineCount};r.runs.push(row);const start=performance.now();await click('Compile and Run');
  try{await page.waitForFunction(({marker,count})=>{const lines=[...document.querySelectorAll('.xterm-rows>div')].map(x=>x.textContent.replace(/\u00a0/g,' '));return lines.filter(x=>x.trim()===marker).length>count&&lines.slice(lines.findLastIndex(x=>x.trim()===marker)+1).some(x=>/^\/.* \$\s*$/.test(x));},{timeout:180000},{marker:work.marker,count:baselineCount});row.status='observed';}catch(e){row.error=String(e);}
  row.elapsedMs=performance.now()-start;row.terminal=await terminal();if(row.error)break;
 }
 await page.screenshot({path:join(out,'public-cargo.png')});
}catch(e){r.error=String(e);if(e.actualSource!==undefined)r.actualSource=e.actualSource;process.exitCode=1;if(page)r.failureBody=await page.evaluate(()=>document.body.innerText).catch(()=>null);}
finally{if(browser)await browser.close();r.finishedAt=new Date().toISOString();await writeFile(join(out,'result.json'),JSON.stringify(r,null,2)+'\n');}
