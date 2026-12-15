import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {auditStartupGate} from './audit_startup_gate.mjs';

export function summarizeGraphPollPair(captures) {
  assert.equal(captures.length,4,'complete ABBA required');
  const arms=['original','fast','fast','original'],runs=[],roots=new Map();
  let browser,lastFinish=0;
  for(const [index,capture] of captures.entries()){
    const arm=arms[index],audit=auditStartupGate(capture);
    assert.equal(capture.memoryGuard,true);assert.ok(capture.memorySamples.length>0);
    assert.equal(typeof capture.root,'string');assert.ok(capture.root.length>0);
    if(roots.has(arm))assert.equal(capture.root,roots.get(arm),'arm root changed');else roots.set(arm,capture.root);
    if(browser)assert.equal(capture.browser,browser);else {assert.ok(capture.browser);browser=capture.browser;}
    const start=Date.parse(capture.startedAt),finish=Date.parse(capture.finishedAt);
    assert.ok(Number.isFinite(start)&&Number.isFinite(finish)&&finish>=start,'invalid capture timestamps');
    assert.ok(start>=lastFinish,'captures overlap');lastFinish=finish;
    runs.push({arm,audit,visits:capture.visits.map(v=>{
      const at=p=>{const found=v.phases.filter(x=>x.phase===p);assert.equal(found.length,1);assert.ok(Number.isFinite(found[0].ms)&&found[0].ms>=0);return found[0].ms;};
      const activation=at('project-activating'),semantic=at('semantic-warming'),ready=at('ready');
      assert.ok(activation<=semantic&&semantic<=ready,'invalid phase ordering');
      return {visit:v.visit,endToEndMs:v.endToEndMs,activationMs:semantic-activation,semanticMs:ready-semantic,activationAndSemanticMs:ready-activation};
    })});
  }
  assert.notEqual(roots.get('original'),roots.get('fast'),'distinct intervention roots required');
  const rows=['cold','reload'].map(visit=>{
    const values=arm=>runs.filter(r=>r.arm===arm).map(r=>r.visits.find(v=>v.visit===visit).endToEndMs);
    const original=values('original'),fast=values('fast');
    const medianOfTwo=x=>{assert.equal(x.length,2);return (x[0]+x[1])/2;};
    return {visit,originalMs:original,fastMs:fast,originalMedianMs:medianOfTwo(original),fastMedianMs:medianOfTwo(fast),fastToOriginal:medianOfTwo(fast)/medianOfTwo(original)};
  });
  return {status:'audited',scope:'guarded single-intervention frontend ABBA diagnostic, two visits per arm per navigation type; not source-built release acceptance',releaseAcceptance:false,browser,runs,rows};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const root=process.argv[2],captures=[];
 for(const [index,arm] of ['original','fast','fast','original'].entries())captures.push(JSON.parse(await readFile(join(root,`${index+1}-${arm}`,'result.json'),'utf8')));
 const result=summarizeGraphPollPair(captures);
 await writeFile(join(root,'summary.json'),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result.rows,null,2));
}
