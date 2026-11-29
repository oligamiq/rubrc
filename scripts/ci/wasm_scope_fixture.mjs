// Tiny local fixture for CDP Wasm value inspection. Never loads application data.
import puppeteer from 'puppeteer';
import {createServer} from 'node:http';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {join,resolve} from 'node:path';
const out=resolve(process.argv[2]??'target/wasm-scope-fixture');await mkdir(out,{recursive:true});
const wat=`(module (import "env" "memory" (memory 1 1 shared)) (global $g (export "sample_global") (mut i32) (i32.const 123456)) (func (export "run") (param $addr i32) (local $expected i32) i32.const 42 local.set $expected local.get $addr local.get $expected i32.store local.get $addr local.get $expected i64.const -1 memory.atomic.wait32 drop))`;
await writeFile(join(out,'fixture.wat'),wat);execFileSync('wasm-tools',['parse',join(out,'fixture.wat'),'-o',join(out,'fixture.wasm')]);const binary=await readFile(join(out,'fixture.wasm'));
const server=createServer((req,res)=>{res.setHeader('Cross-Origin-Opener-Policy','same-origin');res.setHeader('Cross-Origin-Embedder-Policy','require-corp');if(req.url==='/worker.js'){res.setHeader('Content-Type','text/javascript');res.end(`onmessage=async()=>{const memory=new WebAssembly.Memory({initial:1,maximum:1,shared:true});const {instance}=await WebAssembly.instantiateStreaming(fetch('/fixture.wasm'),{env:{memory}});globalThis.fixtureInstance=instance;postMessage('started');instance.exports.run(256);}`);}else if(req.url==='/fixture.wasm'){res.setHeader('Content-Type','application/wasm');res.end(binary);}else{res.setHeader('Content-Type','text/html');res.end('<script>globalThis.worker=new Worker("/worker.js");worker.onmessage=()=>globalThis.started=true;</script>');}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;const result={status:'fail',modes:[]};
try{browser=await puppeteer.launch({executablePath:process.env.RUBRC_CHROME_PATH,headless:true,protocolTimeout:15000,args:['--no-sandbox','--disable-setuid-sandbox']});result.browser=await browser.version();
 for(const early of [false,true]){
  const page=await browser.newPage();await page.goto(`http://127.0.0.1:${server.address().port}/`);await page.waitForFunction(()=>!!globalThis.worker);
  const target=await browser.waitForTarget(t=>t.url().endsWith('/worker.js'));const session=await target.createCDPSession();
  if(early)await session.send('Debugger.enable');await page.evaluate(()=>worker.postMessage('go'));await page.waitForFunction(()=>globalThis.started);
  if(!early)await session.send('Debugger.enable');const pausedP=new Promise((r,j)=>{const timer=setTimeout(()=>j(Error('pause timeout')),5000);session.once('Debugger.paused',e=>{clearTimeout(timer);r(e);});});await session.send('Debugger.pause');const paused=await pausedP;
  const row={early,frames:[],evaluations:[]};result.modes.push(row);
  async function props(id,depth=0){let p;try{p=await session.send('Runtime.getProperties',{objectId:id,ownProperties:true});}catch(e){return [{error:String(e)}];}const values=[];for(const v of p.result??[]){if(v.name==='functions'||v.name==='tables'||v.name==='memories')continue;const x={name:v.name,...v.value};delete x.objectId;if(v.value?.objectId&&depth<3)x.children=await props(v.value.objectId,depth+1);values.push(x);}return values;}
  for(const f of paused.callFrames.slice(0,2)){const x={name:f.functionName,scopes:[]};row.frames.push(x);for(const scope of f.scopeChain??[])if(['local','module'].includes(scope.type)&&scope.object.objectId)x.scopes.push({type:scope.type,values:await props(scope.object.objectId)});}
  for(const expression of ['typeof locals','JSON.stringify(locals)','JSON.stringify(globals)','globalThis.fixtureInstance.exports.sample_global.value']){try{row.evaluations.push({expression,result:await session.send('Debugger.evaluateOnCallFrame',{callFrameId:paused.callFrames[0].callFrameId,expression,returnByValue:true})});}catch(e){row.evaluations.push({expression,error:String(e)});}}
  await session.send('Debugger.resume');await session.send('Debugger.disable');await session.detach();await page.close();
 }
 result.status='captured';
}catch(e){result.error=String(e);process.exitCode=1;}finally{if(browser)await browser.close();await new Promise(r=>server.close(r));await writeFile(join(out,'result.json'),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify({status:result.status,error:result.error,browser:result.browser}));}
