import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdtemp, mkdir, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import {readBuild} from './guest_lifecycle_bench.mjs';
import * as bench from './guest_lifecycle_bench.mjs';

test('failure snapshot preserves allocation size and stderr when UI suffix is truncated',()=>{
  assert.equal(typeof bench.failureDetails,'function');
  const error='memory allocation of 1048576 bytes (aligned to 1 byte) failed';
  const runtime={phase:'reload-required',terminal:{out:()=>'/ $ ',error:()=>error}};
  const detail=bench.failureDetails({__guestRuntime:runtime},error+'x'.repeat(240));
  assert.equal(detail.stderr,error);
  assert.ok(detail.ui.includes(error));
  assert.equal(bench.failureDetails({},'').ui,'');
});
import {assess, analyze, summarize, intervals, schedule, checkBuilds, verifyOutput, completeReport} from './guest_lifecycle_bench.mjs';

const repeated = (a,b) => Array.from({length:30},()=>[a,b]);
test('short baseline floor and long baseline regression',()=>{
  assert.equal(assess(repeated(30,30.9)), 'pass');
  assert.equal(assess(repeated(1000,1040)), 'investigate');
  assert.equal(assess(repeated(1000,1010)), 'pass');
  assert.equal(assess(repeated(1000,1011)), 'investigate');
});
test('insufficient pairs, malformed data and failures cannot pass',()=>{
  assert.equal(assess([[100,100]]),'inconclusive');
  assert.equal(assess([]),'inconclusive');
  for (const bad of [[100,NaN], [0,1], [3,-1], [5,5,5], null, [1,,].slice(0,2)]) {
    assert.throws(()=>assess([...repeated(3,3),bad]));
  }
});
test('paired bootstrap preserves correlation and identifies ambiguous tails',()=>{
  const pairs = Array.from({length:30},(_,i)=>[i**3+1,i**3+1.5]);
  const stats = analyze(pairs);
  assert.deepEqual(stats.median.deltaCI,[0.5,0.5]);
  assert.deepEqual(stats,analyze(pairs));
  assert.equal(stats.verdict,'pass');
  const noisy = repeated(100,100);
  noisy[2][1] = noisy[7][1] = 200;
  assert.equal(assess(noisy),'inconclusive');
  for(let i=0;i<10;i++) noisy[i][1] = 200;
  assert.equal(assess(noisy),'investigate');
});
const row = {mode:'single',command:'check',stage:'warm',phase:'measure',index:0,off:{cargo:1,terminal:3},b:{cargo:1,terminal:2}};
test('reject pooled layouts, duplicate pairs and incomplete trials',()=>{
  assert.throws(()=>summarize([row,{...row,mode:'multi'}]), /layout/);
  assert.throws(()=>summarize([row,row]), /duplicate/);
  assert.throws(()=>summarize([{...row,b:undefined}]), /incomplete/);
  const pilot = {...row,phase:'pilot'};
  const result = summarize([row,pilot]);
  assert.equal(result['check:warm'].cargo.count,1);
  assert.equal(result['check:warm'].cargo.verdict,'inconclusive');
});
test('per-command cold sessions alternate arms and exclude ten pilots',()=>{
  const plan = schedule();
  assert.equal(plan.length,4*40);
  assert.ok(plan.slice(0,40).every(s=>s.phase==='pilot'));
  for (const cmd of ['run','metadata','check','build']) {
    const group=plan.filter(s=>s.command===cmd);
    assert.equal(group.filter(s=>s.phase==='measure').length,30);
    assert.ok(group.every((s,i)=>s.order.join() === (i%2?'b,off':'off,b')));
  }
});
test('final reports require all pilots and measurements with matching order',()=>{
  const rows=schedule().flatMap(trial=>['cold','warm','edit','error','fixed'].map(stage=>({
    ...row,...trial,stage,off:{cargo:1,terminal:3,child:1},b:{cargo:1,terminal:3,child:1},
  })));
  assert.throws(()=>completeReport(rows.slice(1)),/missing/);
  assert.throws(()=>completeReport([...rows.slice(0,-1),rows[0]]),/schedule/);
  assert.throws(()=>completeReport([{...rows[0],order:['b','off']},...rows.slice(1)]),/schedule/);
});
test('separate child execution from Cargo and terminal latency',()=>{
  const marks={start:1,begin:3,end:73,prompt:80,childStart:23,childEnd:43};
  assert.deepEqual(intervals(marks,true),{cargo:50,child:20,terminal:79});
  assert.throws(()=>intervals({...marks,childEnd:91},true));
  assert.throws(()=>intervals(marks,false));
  assert.throws(()=>intervals({start:0,begin:1,end:42,prompt:44},true));
});
test('reject instrumentation, reused cores and unmatched guest inputs',()=>{
  const a={mode:'multi',variant:'off',native:1,probe:false,core:'a'.repeat(64),inputs:{guests:'1',frontend:'same'}};
  const b={...a,variant:'b',core:'b'.repeat(64)};
  checkBuilds(a,b,'multi');
  for (const extra of [{core:a.core},{variant:'off'},{native:0},{mode:'single'},{probe:true},{inputs:{guests:'2'}}]) {
    assert.throws(()=>checkBuilds(a,{...b,...extra},'multi'));
  }
});
test('pilot sessions verify the actual core bytes before launch',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'gl-pilot-'));
  await mkdir(join(dir,'assets'));
  const core=createHash('sha256').update('baseline').digest('hex');
  const name=join(dir,'assets',`vfs.core-multi-${core}.wasm`);
  await writeFile(name,'baseline');
  for(const asset of ['std-cache.json','rust-src.sqfs','local-target.vfsbr','shell-guest.wasm']) await writeFile(join(dir,asset),asset);
  await writeFile(join(dir,'multi.inputs'),`variant=off\nnative=1\nfrontend=revision\n${core}  guests.sha256\ncore=${core}\n`);
  await assert.rejects(readBuild(dir,'multi'),/measurementTrace/);
  for(const trace of ['1','0\nmeasurementTrace=1']) {
    await writeFile(join(dir,'multi.inputs'),`variant=off\nnative=1\nfrontend=revision\n${core}  guests.sha256\ncore=${core}\nmeasurementTrace=${trace}\n`);
    await assert.rejects(readBuild(dir,'multi'),/measurementTrace/);
  }
  await writeFile(join(dir,'multi.inputs'),`variant=off\nnative=1\nfrontend=revision\n${core}  guests.sha256\ncore=${core}\nmeasurementTrace=0\n`);
  assert.equal((await readBuild(dir,'multi')).bytes,8);
  await writeFile(name,'changed');
  await assert.rejects(readBuild(dir,'multi'),/changed core/);
});
test('reject an unexpected second prompt or stale build output',()=>{
  assert.throws(()=>verifyOutput('check','warm','Finished profile\n/ $ \n/ $ '));
  assert.throws(()=>verifyOutput('build','fixed','Finished profile\nGL_FIRST\n/ $ '));
});
test('reject stale output and distinguish metadata from compiler errors',()=>{
  verifyOutput('run','error','E0308\nCommand exited with status: 101\n/ $ ');
  assert.throws(()=>verifyOutput('run','error','E0308\nGL_FIRST\nCommand exited with status: 101\n/ $ '));
  assert.throws(()=>verifyOutput('run','fixed','Finished\nGL_FIRST\n/ $ '));
  assert.throws(()=>verifyOutput('check','warm','@gl cargo_opt 2\nFinished\n/ $ '));
  verifyOutput('metadata','cold','{"packages":[{}],"workspace_root":"/"}\n/ $ ');
  assert.throws(()=>verifyOutput('metadata','cold','cargo metadata\n/ $ '));
});
