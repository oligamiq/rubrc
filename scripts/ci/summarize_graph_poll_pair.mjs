import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {auditStartupGate} from './audit_startup_gate.mjs';
const root=process.argv[2],arms=['original','fast','fast','original'],runs=[];
let browser,lastFinish=0;
for(const [index,arm] of arms.entries()){
 const capture=JSON.parse(await readFile(join(root,`${index+1}-${arm}`,'result.json'),'utf8'));
 const audit=auditStartupGate(capture);
 assert.equal(capture.memoryGuard,true);assert.ok(capture.memorySamples.length>0);
 if(browser)assert.equal(capture.browser,browser);else browser=capture.browser;
 assert.ok(Date.parse(capture.startedAt)>=lastFinish);lastFinish=Date.parse(capture.finishedAt);
 runs.push({arm,audit,visits:capture.visits.map(v=>{
  const at=p=>{const found=v.phases.filter(x=>x.phase===p);assert.equal(found.length,1);return found[0].ms;};
  return {visit:v.visit,endToEndMs:v.endToEndMs,activationMs:at('semantic-warming')-at('project-activating'),semanticMs:at('ready')-at('semantic-warming'),activationAndSemanticMs:at('ready')-at('project-activating')};
 })});
}
const rows=['cold','reload'].map(visit=>{
 const values=arm=>runs.filter(r=>r.arm===arm).map(r=>r.visits.find(v=>v.visit===visit).endToEndMs);
 const original=values('original'),fast=values('fast');
 const mean=x=>x.reduce((a,b)=>a+b,0)/x.length;
 return {visit,originalMs:original,fastMs:fast,originalMedianMs:mean(original),fastMedianMs:mean(fast),fastToOriginal:mean(fast)/mean(original)};
});
const result={status:'audited',scope:'guarded interval-only ABBA diagnostic, two visits per arm per navigation type; not source-built release acceptance',releaseAcceptance:false,browser,runs,rows};
await writeFile(join(root,'summary.json'),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(rows,null,2));
