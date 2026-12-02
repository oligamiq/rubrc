// Unmodified public UI discovery. Not a release acceptance benchmark.
import puppeteer from 'puppeteer';
import {mkdir,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
const out=resolve(process.argv[2]);await mkdir(out,{recursive:true});
const r={url:'https://rubrc.pages.dev/',startedAt:new Date().toISOString(),scope:'public DOM and keyboard discovery; no private runtime hooks',responses:[],errors:[],console:[]};
let browser,page;
try{
 browser=await puppeteer.launch({headless:true,protocolTimeout:240000,args:['--no-sandbox','--disable-setuid-sandbox']});r.browser=await browser.version();page=await browser.newPage();await page.setViewport({width:1280,height:900});
 await page.evaluateOnNewDocument(()=>Object.defineProperty(navigator,'hardwareConcurrency',{get:()=>4}));
 page.on('response',x=>r.responses.push({url:x.url(),status:x.status()}));page.on('pageerror',e=>r.errors.push(String(e)));
 page.on('console',x=>{if(r.console.length<1000)r.console.push({type:x.type(),text:x.text(),epochMs:Date.now()});});
 const start=performance.now();await page.goto(r.url,{waitUntil:'domcontentloaded',timeout:60000});
 await page.waitForFunction(()=>[...document.querySelectorAll('.xterm-rows>div')].some(row=>/^\/.* \$\s*$/.test(row.textContent.replace(/\u00a0/g,' '))),{timeout:180000});
 r.promptMs=performance.now()-start;
 r.before=await page.evaluate(()=>({body:document.body.innerText.slice(-12000),editorInputs:[...document.querySelectorAll('.monaco-editor textarea')].map(x=>({role:x.getAttribute('role'),label:x.getAttribute('aria-label')}))}));
 await page.click('.monaco-editor textarea');await page.keyboard.down('Control');await page.keyboard.press('KeyA');await page.keyboard.up('Control');await page.keyboard.sendCharacter('fn main() { let _ = std:: }');
 await page.keyboard.down('Control');await page.keyboard.press('End');await page.keyboard.up('Control');await page.keyboard.press('ArrowLeft');await page.keyboard.press('ArrowLeft');await page.keyboard.down('Control');await page.keyboard.press('Space');await page.keyboard.up('Control');
 try{await page.waitForFunction(()=>[...document.querySelectorAll('.suggest-widget .monaco-list-row')].some(x=>x.getClientRects().length&&/alloc|collections|thread/.test(x.textContent)),{timeout:60000});r.completionSeenMs=performance.now()-start;}catch(e){r.completionError=String(e);}
 r.after=await page.evaluate(()=>({body:document.body.innerText.slice(-16000),suggestions:[...document.querySelectorAll('.suggest-widget .monaco-list-row')].map(x=>x.textContent)}));
 await page.screenshot({path:join(out,'public-after.png')});
}catch(e){r.error=String(e);process.exitCode=1;if(page){r.failureBody=await page.evaluate(()=>document.body.innerText).catch(()=>null);await page.screenshot({path:join(out,'failure.png')}).catch(()=>{});}}
finally{if(browser)await browser.close();r.finishedAt=new Date().toISOString();await writeFile(join(out,'result.json'),JSON.stringify(r,null,2)+'\n');}
