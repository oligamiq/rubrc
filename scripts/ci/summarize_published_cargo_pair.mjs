import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {auditPublicUiCargo} from './audit_public_ui_cargo.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
export function summarizeVisits(visits){
 assert.deepEqual(visits.map(x=>x.arm),['published','candidate','candidate','published']);
 assert.ok(visits.every(x=>x.audit.status==='prefix-pass'&&x.audit.rows.length===2));
 const rows=['initial','unchanged'].map(kind=>{
  const values=arm=>visits.filter(v=>v.arm===arm).map(v=>v.audit.rows.find(r=>r.kind===kind)?.elapsedMs);
  const published=values('published'),candidate=values('candidate');
  assert.ok([...published,...candidate].every(x=>Number.isFinite(x)&&x>0));
  const median=xs=>[...xs].sort((a,b)=>a-b).reduce((a,b)=>a+b,0)/2;
  return {kind,publishedMs:published,candidateMs:candidate,publishedMedianMs:median(published),candidateMedianMs:median(candidate),candidateToPublished:median(candidate)/median(published),observedMedianNonRegression:median(candidate)<=median(published)};
 });
 return {scope:'two visits per product in serial ABBA; descriptive medians, not statistical assurance',rows,releaseAcceptance:false,editCorrectnessIncluded:false};
}
export async function summarizePair(dir){
 const pair=JSON.parse(await readFile(join(dir,'result.json'),'utf8'));assert.equal(pair.status,'audited');assert.equal(pair.visits.length,4);
 const visits=[];let environment,files,sourceShape;
 for(const [index,arm] of pair.order.entries()){
  const visitDir=join(dir,`${index+1}-${arm}`),capture=JSON.parse(await readFile(join(visitDir,'result.json'),'utf8'));
  assert.equal(capture.runCount,2);assert.equal(capture.runs.length,2);
  const audit=auditPublicUiCargo(capture,{scope:'initial-and-unchanged'});
  const env={browser:capture.browser,viewport:capture.viewport,hardwareConcurrencyHint:capture.hardwareConcurrencyHint,promptPolicy:capture.promptPolicy,preparationPolicy:capture.preparationPolicy??'legacy target-and-clear barriers',memoryGuard:capture.memoryGuard??false,memoryGuardSha256:capture.memoryGuardSha256??null};
  if(capture.memoryGuard){assert.ok(capture.memorySamples?.length>0);assert.equal(sha(await readFile(join(visitDir,'browser_memory_guard.mjs'))),capture.memoryGuardSha256,'memory guard harness hash mismatch');}
  if(environment)assert.deepEqual(env,environment);else environment=env;
  if(files)assert.deepEqual(capture.harnessFiles,files);else files=capture.harnessFiles;
  assert.ok(files?.length===3);
  for(const f of files)assert.equal(sha(await readFile(join(visitDir,f.name))),f.sha256,'captured harness hash mismatch');
  assert.equal(files.find(f=>f.name==='measure_public_ui_cargo.mjs').sha256,pair.harnessSha256);
  const shape=capture.runs[0].workload.source.replaceAll(capture.token,'<TOKEN>');
  if(sourceShape)assert.equal(shape,sourceShape);else sourceShape=shape;
  assert.ok(capture.runs.every(r=>r.baselineCount===0),'old marker must be absent before each run');
  const failedResponses=capture.responses.filter(x=>x.status>=400);assert.deepEqual(failedResponses,[],'failed asset requests');
  visits.push({arm,audit,origin:capture.url,root:capture.root,externalHttpResources:[...new Set(capture.responses.map(x=>x.url).filter(x=>/^https?:/.test(x)&&!x.startsWith(capture.url)))]});
 }
 return {...summarizeVisits(visits),environment,harnessFiles:files,visits,sourceShape};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){const dir=resolve(process.argv[2]);const summary=await summarizePair(dir);await writeFile(join(dir,'audited-summary.json'),JSON.stringify(summary,null,2)+'\n');console.log(JSON.stringify(summary.rows,null,2));}
