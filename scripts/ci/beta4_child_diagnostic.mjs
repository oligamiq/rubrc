// Measurement branch only. Instrument a disposable git archive, never the checkout.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';

export function measure({samples,children}) {
  assert.deepEqual(samples.map(s=>s.stage),['cold','warm','edit','error','fixed']);
  assert.equal(children.length,4);
  const ids=new Set();
  function ordered(times,n){
    assert.equal(times.length,n);
    times.forEach((v,i)=>assert.ok(Number.isFinite(v)&&v>=0&&(!i||v>=times[i-1])));
  }
  ordered(samples.flatMap(s=>[s.start,s.end]),10);
  return samples.filter(s=>s.stage!=='error').map(({stage,start,end},i)=>{
    const {runId,moduleBytes,imageBytes,deltaBytes,parent:p,worker:w}=children[i];
    assert.ok(Number.isSafeInteger(runId)&&runId>0&&!ids.has(runId));ids.add(runId);
    for(const b of [moduleBytes,imageBytes,deltaBytes])assert.ok(Number.isSafeInteger(b)&&b>=0);
    assert.ok(moduleBytes>0);
    ordered([start,...p,end],11);ordered(w,5);
    return {stage,runId,moduleBytes,imageBytes,deltaBytes,
      snapshot:p[1]-p[0],upload:p[2]-p[1],create:p[3]-p[2],post:p[4]-p[3],
      startupAck:p[5]-p[2],roundTrip:p[6]-p[2],apply:p[7]-p[6],cleanup:p[8]-p[7],prompt:end-p[8],
      materialize:w[1]-w[0],instantiate:w[2]-w[1],execute:w[3]-w[2],delta:w[4]-w[3]};
  });
}

// Ack includes scheduling and message delivery, not just Worker creation.
// Parent and worker spans overlap: never add their durations together.
export function instrument(dir){
  const root=fs.realpathSync('.'),ui=fs.realpathSync(dir);
  assert.equal(path.dirname(ui),path.join(root,'target'));
  assert.match(path.basename(ui),/^b4-ui\.[a-zA-Z0-9]{8}$/);
  function patch(rel,edits){
    const file=path.join(ui,rel);
    assert.equal(fs.realpathSync(file),file);
    const stat=fs.statSync(file);assert.ok(stat.isFile()&&stat.nlink===1);
    let text=fs.readFileSync(file,'utf8');
    assert.equal(text,execFileSync('git',['show','HEAD:'+rel],{encoding:'utf8'}));
    for(const [from,to] of edits){
      assert.equal(text.split(from).length,2,from);
      text=text.replace(from,()=>to);
    }
    fs.writeFileSync(file,text);
    console.log('diagnostic',rel,createHash('sha256').update(text).digest('hex'));
  }
  patch('lib/src/child_process_bridge.ts',[
    ['const baseline = snapshotFilesystem(options.filesystemRoot);',`const began=performance.now();
      const baseline = snapshotFilesystem(options.filesystemRoot);`],
    ['request = current;\n      childRequests.set',`const trace=current.__b4ChildTrace={runId,moduleBytes:expectedModuleBytes,imageBytes:0,parent:[began,performance.now()]};
      for(const f of current.isolated.image.values())trace.imageBytes+=f.data?.byteLength??0;
      (globalThis.__b4ChildTrace??=[]).push(trace);
      request = current;
      childRequests.set`],
    ['const worker = createWorker(options.workerUrl, { type: "module" });',`const diag=current.__b4ChildTrace;
        diag.parent.push(performance.now());
        const worker = createWorker(options.workerUrl, { type: "module" });
        diag.parent.push(performance.now());`],
    ['setupSucceeded = true;',`diag.parent.push(performance.now());setupSucceeded = true;`],
    ['if (current.isolated && event.data && "stream" in event.data)',`if(event.data?.__b4ChildAck){diag.parent.push(performance.now());return;}
            if (current.isolated && event.data && "stream" in event.data)`],
    ['complete(current, normalizeWorkerResult(event.data));',`diag.parent.push(performance.now());
            diag.worker=event.data.__b4ChildTrace;
            diag.deltaBytes=event.data.deltaBytes;
            complete(current, normalizeWorkerResult(event.data));
            diag.parent.push(performance.now());`],
    ['result.delta,\n          );',`result.delta,
          );current.__b4ChildTrace.parent.push(performance.now());`],
  ]);
  patch('page/src/worker_process/vfs_bindings/child_process_worker.ts',[
    ['const root = image && materialize(image);',`globalThis.postMessage({__b4ChildAck:true});
    const marks=[performance.now()];
    const root = image && materialize(image);
    marks.push(performance.now());`],
    ['const status = wasi.start(',`marks.push(performance.now());
    const status = wasi.start(`],
    ['globalThis.postMessage({\n      status: status >>> 0,',`marks.push(performance.now());
    const delta=changes(root.dir,image);
    marks.push(performance.now());
    let deltaBytes=0;
    for(const f of delta.values())deltaBytes+=f?.data?.byteLength??0;
    globalThis.postMessage({
      __b4ChildTrace:marks,deltaBytes,status: status >>> 0,`],
    ['delta: changes(root.dir, image)','delta'],
  ]);
  patch('scripts/ci/beta4_ui.mjs',[
    ['\n  save(row);',`\n  row.children=await page.evaluate(()=>globalThis.__b4ChildTrace);
  save(row);`],
  ]);
}

async function diagnose(dir){
  const ui=fs.realpathSync(dir);
  assert.equal(path.dirname(ui),path.resolve('target'));
  assert.match(path.basename(ui),/^b4-ui\.[a-zA-Z0-9]{8}$/);
  const {visit}=await import(pathToFileURL(path.join(ui,'scripts/ci/beta4_ui.mjs')));
  const {verifyBundle}=await import('./beta4_inputs.mjs');
  const inputs=verifyBundle('inputs.json');
  assert.equal(inputs.beta4.meta.sourceSha,process.env.GITHUB_SHA);
  const archive=fs.readFileSync('target.vfsbr');
  const file='ci-logs/child.jsonl';assert.ok(!fs.existsSync(file));
  for(let iteration=0;iteration<6;iteration++){
    for(const mode of iteration%2?['multi','single']:['single','multi']){
      const core=inputs.beta4.meta.coreSha256ByMode[mode];
      console.log(new Date().toISOString(),mode,iteration,core);
      let row;
      await visit({root:path.resolve('beta4'),archive,core,mode,version:'beta4',iteration,command:'run',save:r=>{
        row=r;fs.appendFileSync(file,JSON.stringify(r)+'\n');
      }});
      const timings=measure(row);
      fs.appendFileSync('ci-logs/child-spans.jsonl',JSON.stringify({mode,iteration,core,timings})+'\n');
      console.log('fixed',timings.at(-1));
    }
  }
}

if(import.meta.main){
  const [dir,action]=process.argv.slice(2);
  assert.equal(process.env.BETA4_MODE,'beta4-child');
  assert.equal(process.env.RUBRC_LIFECYCLE,'b');
  if(action==='prepare')instrument(dir);
  else {assert.equal(action,undefined);await diagnose(dir);}
}
