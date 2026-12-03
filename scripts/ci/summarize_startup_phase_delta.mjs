import assert from 'node:assert/strict';
import{readFile,writeFile}from'node:fs/promises';
import{pathToFileURL}from'node:url';
import{auditStartupGate}from'./audit_startup_gate.mjs';
const phases=['vfs-starting','sysroots-loading','analyzer-initializing','project-activating','semantic-warming','ready'];
export function phaseIntervals(visit){
 assert.deepEqual(visit.phases.map(p=>p.phase),phases,'unknown/missing/duplicate phase transitions');
 let previous=0;
 return visit.phases.map((p,i)=>{assert.ok(Number.isFinite(p.ms)&&p.ms>=previous,'nonmonotonic phase clock');const elapsed=p.ms-previous;previous=p.ms;return{interval:i===0?'navigation-to-vfs-start':phases[i-1],ms:elapsed};});
}
export function compareStartupPhases(before,after){
 const baseline=auditStartupGate(before),candidate=auditStartupGate(after);
 return{scope:'descriptive cross-run cold/reload phase deltas; phase timestamps converted to intervals, NOT CPU time or isolated causal proof',baselineGate:baseline.status,candidateGate:candidate.status,releaseAcceptance:false,visits:before.visits.map((v,i)=>{
 const a=phaseIntervals(v),b=phaseIntervals(after.visits[i]);
 return{visit:v.visit,baselineEndToEndMs:v.endToEndMs,candidateEndToEndMs:after.visits[i].endToEndMs,endToEndDeltaMs:after.visits[i].endToEndMs-v.endToEndMs,intervals:a.map((row,j)=>({interval:row.interval,baselineMs:row.ms,candidateMs:b[j].ms,deltaMs:b[j].ms-row.ms})),note:'ready phase clock and harness readyMs use distinct capture timestamps; no forced equality'};
 })};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){const [a,b,out]=process.argv.slice(2);const r=compareStartupPhases(JSON.parse(await readFile(a,'utf8')),JSON.parse(await readFile(b,'utf8')));await writeFile(out,JSON.stringify(r,null,2)+'\n');console.log(r);}
