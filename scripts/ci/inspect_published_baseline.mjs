// Read-only discovery of the unmodified deployed site; not an acceptance benchmark.
import puppeteer from 'puppeteer';
import {mkdir,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {createHash} from 'node:crypto';
const out=resolve(process.argv[2]);await mkdir(out,{recursive:true});
const report={url:'https://rubrc.pages.dev/',startedAt:new Date().toISOString(),scope:'unmodified public baseline discovery, not timing acceptance',responses:[],errors:[],console:[]};
let browser;
try{
 browser=await puppeteer.launch({headless:true,protocolTimeout:180000,args:['--no-sandbox','--disable-setuid-sandbox']});
 report.browser=await browser.version();const page=await browser.newPage();await page.setViewport({width:1280,height:900});
 page.on('response',r=>report.responses.push({url:r.url(),status:r.status(),headers:r.headers()}));
 page.on('pageerror',e=>report.errors.push(String(e)));
 page.on('console',m=>{if(report.console.length<400)report.console.push({type:m.type(),text:m.text()});});
 await page.goto(report.url,{waitUntil:'domcontentloaded',timeout:60000});
 report.html=await page.content();report.htmlSha256=createHash('sha256').update(report.html).digest('hex');
 // Wait for actual DOM changes until startup overlay disappears, not an arbitrary sleep.
 try{await page.waitForFunction(()=>document.querySelector('.monaco-editor')&&!document.body.innerText.includes('Starting Rust'),{timeout:120000});}catch(e){report.waitError=String(e);}
 report.state=await page.evaluate(()=>({title:document.title,body:document.body.innerText.slice(-12000),testApiPresent:!!window.__rubrcLspTest,monacoPresent:!!window.monaco,crossOriginIsolated,hardwareConcurrency:navigator.hardwareConcurrency,scripts:[...document.scripts].map(s=>s.src),editorCount:document.querySelectorAll('.monaco-editor').length}));
 await page.screenshot({path:join(out,'public-page.png')});
}catch(e){report.error=String(e);process.exitCode=1;}finally{if(browser)await browser.close();report.finishedAt=new Date().toISOString();await writeFile(join(out,'discovery.json'),JSON.stringify(report,null,2)+'\n');}
