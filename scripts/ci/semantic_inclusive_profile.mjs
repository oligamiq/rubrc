import assert from 'node:assert/strict';
// Inclusive presence per sample, NOT sum of recursive occurrences or CPU time.
export function summarizeInclusive(profile, excludedLeaves = []) {
 const nodes=new Map(), parents=new Map();
 for(const n of profile.nodes){assert.ok(!nodes.has(n.id),'duplicate node');nodes.set(n.id,n);}
 for(const n of profile.nodes)for(const c of n.children??[]){assert.ok(nodes.has(c),'missing child');assert.ok(!parents.has(c),'multiple parents');parents.set(c,n.id);}
 const samples=profile.samples??[], deltas=profile.timeDeltas??[];
 assert.equal(samples.length,deltas.length);
 const totals=new Map();let included=0,excluded=0;
 for(let i=0;i<samples.length;i++){
  let id=samples[i];assert.ok(nodes.has(id),'missing sampled node');const w=deltas[i];assert.ok(Number.isFinite(w)&&w>=0);
  const omit=excludedLeaves.includes(nodes.get(id).callFrame.functionName);
  const seenNodes=new Set(),seenFrames=new Set();
  while(id!==undefined){assert.ok(!seenNodes.has(id),'cycle');seenNodes.add(id);const f=nodes.get(id).callFrame;
   const key=JSON.stringify([f.scriptId,f.url,f.functionName,f.lineNumber,f.columnNumber]);
   if(!omit&&!seenFrames.has(key)){const t=totals.get(key)??{...f,sampleMicroseconds:0};t.sampleMicroseconds+=w;totals.set(key,t);seenFrames.add(key);}
   id=parents.get(id);
  }
  if(omit)excluded+=w;else included+=w;
 }
 const frames=[...totals.values()].sort((a,b)=>b.sampleMicroseconds-a.sampleMicroseconds);
 for(const f of frames)assert.ok(f.sampleMicroseconds<=included,'recursive weight inflation');
 return {scope:'inclusive frame presence per sample; ancestors overlap; not CPU time or removable latency',includedSampleMicroseconds:included,excludedSampleMicroseconds:excluded,frames};
}
