// Attribute leaf lock samples to immediate recorded callers, not CPU cost.
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
export function summarizeLockCallers(profile,lockName){
 const nodes=new Map(profile.nodes.map(n=>[n.id,n])),parents=new Map();
 for(const n of profile.nodes)for(const c of n.children??[]){assert.ok(!parents.has(c),'multiple profile parents');parents.set(c,n.id);}
 assert.equal(profile.samples.length,profile.timeDeltas.length);
 const counts=new Map();let total=0,lockWeight=0;
 for(let i=0;i<profile.samples.length;i++){
  const n=nodes.get(profile.samples[i]),weight=profile.timeDeltas[i];assert.ok(n);assert.ok(Number.isFinite(weight)&&weight>=0);total+=weight;
  if(n.callFrame.functionName!==lockName)continue;
  lockWeight+=weight;const caller=nodes.get(parents.get(n.id))?.callFrame;assert.ok(caller,'lock leaf without recorded caller');
  const key=JSON.stringify([caller.scriptId,caller.url,caller.functionName,caller.lineNumber,caller.columnNumber]);
  const row=counts.get(key)??{frame:caller,sampleWeightUs:0,samples:0};row.sampleWeightUs+=weight;row.samples++;counts.set(key,row);
 }
 return {scope:'leaf lock sample attribution to immediate caller; NOT dynamic call counts, CPU usage, or removable wall time',totalSampleWeightUs:total,lockSampleWeightUs:lockWeight,lockFraction:total?lockWeight/total:0,callers:[...counts.values()].sort((a,b)=>b.sampleWeightUs-a.sampleWeightUs)};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){const [input,lockName,output]=process.argv.slice(2);const r=summarizeLockCallers(JSON.parse(await readFile(input)),lockName);await writeFile(output,JSON.stringify(r,null,2)+'\n');console.log({lockFraction:r.lockFraction,callers:r.callers.length,top:r.callers.slice(0,10)});}
