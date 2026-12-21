import assert from 'node:assert/strict';
import fs from 'node:fs';
import {analyze} from '../guest_lifecycle_bench.mjs';
export const stages=['cold','warm','edit','error','fixed'];
const commands=['check','build','run','metadata'];
export function schedule(shard){
 if(shard!==undefined)assert.ok(commands.includes(shard),'invalid command shard');
 const trials=[];
 for(let iteration=0;iteration<40;iteration++)for(const command of (shard===undefined?commands:[shard])){
   trials.push({iteration,command,order:iteration%2?['beta4','beta3']:['beta3','beta4']});
 }
 return trials;
}
export function replay(rows,shard){
 const plan=schedule(shard),data={startup:[]},cores={};let i=0;
 assert.equal(rows.length,2*plan.length);
 assert.ok(['single','multi'].includes(rows[0].mode));
 assert.ok(rows[0].browser);
 for(const {command,order,iteration} of plan){
  const both={};
  for(const version of order){
   const visit=rows[i++];
   assert.ok(!visit.failed && visit.browser===rows[0].browser && visit.mode===rows[0].mode);
   assert.deepEqual([visit.command,visit.iteration,visit.version],[command,iteration,version]);
   assert.match(visit.core,/^[a-f0-9]{64}$/);
   assert.equal(cores[version]??=visit.core,visit.core);
   assert.ok(Number.isFinite(visit.ready) && visit.ready>0 && visit.ready<=120000);
   assert.deepEqual(visit.samples.map(s=>s.stage),stages);
   let prev=visit.ready;const times={startup:prev};
   for(const {stage,start,end} of visit.samples){
    assert.ok([start,end].every(Number.isFinite) && start>=prev && end>start && end-start<=120000);
    times[`${command}:${stage}`]=end-start;prev=end;
   }
   both[version]=times;
  }
  if(iteration>=10)for(const [key,a] of Object.entries(both.beta3))(data[key]??=[]).push([a,both.beta4[key]]);
 }
 assert.notEqual(cores.beta3,cores.beta4);
 return data;
}
export function summarize(pairs){
 // Reuse only the matched bootstrap; its first and second vectors are the two releases.
 const result=analyze(pairs);
 for(const key of ['median','p95']){
   const {off,b,...rest}=result[key];result[key]={beta3:off,beta4:b,...rest};
 }
 const split=first=>{
   const block=pairs.filter((_,i)=>Math.floor(i/(pairs.length===120?4:1))%2===first).map(([a,b])=>b-a).sort((a,b)=>a-b);
   return (block[Math.floor((block.length-1)/2)]+block[Math.floor(block.length/2)])/2;
 };
 result.pairedMedianByFirst={beta3:split(0),beta4:split(1)};
 return result;
}
if(import.meta.main){
 const rows=fs.readFileSync(process.argv[2],'utf8').trim().split('\n').map(line=>JSON.parse(line));
 const shard=process.argv[3];
 const data=replay(rows,shard),report={mode:rows[0].mode,command:shard,browser:rows[0].browser,conditions:{}};
 for(const [key,pairs] of Object.entries(data)){
   const r=summarize(pairs);
   if(key==='startup'){delete r.verdict;report.startup=r;}else report.conditions[key]=r;
 }
 console.log(JSON.stringify(report,null,2));
}
