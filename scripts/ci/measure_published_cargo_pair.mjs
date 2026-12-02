// Serial same-host public-snapshot vs candidate product comparison, never parallel browsers.
import {spawn} from 'node:child_process';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import {cpus,totalmem,platform,release} from 'node:os';
import {auditPublicUiCargo} from './audit_public_ui_cargo.mjs';
const [baseline,candidate,outArg]=process.argv.slice(2),out=resolve(outArg);await mkdir(out);
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const r={scope:'same-host same-harness ABBA initial/unchanged whole-product comparison; edit correctness tested separately; product toolchain versions may differ',startedAt:new Date().toISOString(),environment:{platform:platform(),release:release(),cpus:cpus().map(x=>x.model),totalmem:totalmem(),node:process.version},arms:{published:resolve(baseline),candidate:resolve(candidate)},order:['published','candidate','candidate','published'],visits:[]};
const file=new URL('./measure_public_ui_cargo.mjs',import.meta.url);r.harnessSha256=hash(await readFile(file));
try{
 for(const [index,arm] of r.order.entries()){
  const dir=join(out,`${index+1}-${arm}`);
  const code=await new Promise((res,rej)=>{const child=spawn(process.execPath,[file.pathname,r.arms[arm],dir],{env:{...process.env,RUBRC_UI_CARGO_RUNS:'2'},stdio:'inherit'});child.on('error',rej);child.on('exit',(code,signal)=>res({code,signal}));});
  const capture=JSON.parse(await readFile(join(dir,'result.json'),'utf8'));
  const visit={index,arm,dir,...code};r.visits.push(visit);
  if(code.code!==0)throw Error(`${arm} visit failed: ${capture.error??JSON.stringify(code)}`);
  if(capture.harnessFiles.find(x=>x.name==='measure_public_ui_cargo.mjs')?.sha256!==r.harnessSha256)throw Error('harness changed during pair');
  visit.audit=auditPublicUiCargo(capture,{scope:'initial-and-unchanged'});
  visit.browser=capture.browser;visit.viewport=capture.viewport;visit.hardwareConcurrencyHint=capture.hardwareConcurrencyHint;
  await writeFile(join(out,'progress.json'),JSON.stringify(r,null,2)+'\n');
 }
 const first=r.visits[0];for(const visit of r.visits){if(visit.browser!==first.browser||JSON.stringify(visit.viewport)!==JSON.stringify(first.viewport)||visit.hardwareConcurrencyHint!==first.hardwareConcurrencyHint)throw Error('environment mismatch');}
 r.status='audited';r.under30sAcceptance=false;
}catch(e){r.status='failed';r.error=String(e);process.exitCode=1;}finally{r.finishedAt=new Date().toISOString();await writeFile(join(out,'result.json'),JSON.stringify(r,null,2)+'\n');}
