// Bounded execution of the unchanged schedule. One private directory per campaign.
// Never resume a failed, partial or skipped trial, even if some samples look good.
import assert from 'node:assert/strict';
import {appendFile, mkdir, readFile, readdir, writeFile} from 'node:fs/promises';
import {join, resolve} from 'node:path';
import {cpus,release} from 'node:os';
import {pathToFileURL} from 'node:url';
import {digest} from '../../../scripts/finalize_vfs_asset.mjs';
import {schedule, intervals, checkBuilds, readBuild, session, completeReport} from '../../../scripts/guest_lifecycle_bench.mjs';

const stages=['cold','warm','edit','error','fixed'];
const plan=schedule();
const name=(mode,next)=>next===0?`${mode}.jsonl`:`${mode}-${String(next).padStart(3,'0')}.jsonl`;

export function replay(blocks,config) {
  const {mode,off,b}=config;
  checkBuilds(off,b,mode);
  assert.deepEqual(off.inputs.configuration.filter(line=>line.startsWith('measurementTrace=')),['measurementTrace=0']);
  const rows=[], generations=new Set();
  let next=0,browser;
  for(const block of blocks) {
    const [{time,...header},...events]=block;
    assert.deepEqual(header,config,'different build or measurement environment');
    assert.ok(events.length,'empty shard');
    let pos=0;
    while(pos<events.length) {
      const trial=plan[next];
      assert.ok(trial,'extra trials');
      const take=(event,arm,stage)=>{
        const row=events[pos++];
        assert.ok(row,'partial trial');
        assert.notEqual(row.event,'failed',`failed ${row.arm} ${row.command} ${row.stage}: ${row.reason}`);
        for(const [key,value] of Object.entries({...trial,mode,event,arm,stage})) assert.deepEqual(row[key],value,`wrong ${key} at trial ${next}`);
        return row;
      };
      const arms={};
      for(const arm of trial.order) {
        take('start',arm);
        const ready=take('ready',arm);
        browser??=ready.browser;
        assert.ok(browser && ready.browser===browser,'browser changed');
        assert.equal(ready.layout,`Wasm memory: ${mode} (${mode==='single'?1:6} shared)`);
        assert.deepEqual([...new Set(ready.requests)],[`vfs.core-${mode}-${config[arm].core}.wasm`]);
        assert.ok(ready.generation && !generations.has(ready.generation),'reused generation');
        generations.add(ready.generation);
        const runs=new Set();
        arms[arm]={};
        for(const stage of stages) {
          const {marks}=take('sample',arm,stage);
          assert.equal(marks.generation,ready.generation);
          assert.equal(marks.phase,'ready');
          assert.ok(!marks.invalid && marks.run!==undefined && !runs.has(marks.run));
          runs.add(marks.run);
          arms[arm][stage]=intervals(marks,trial.command==='run' && stage!=='error');
        }
      }
      for(const stage of stages) {
        const pair=take('pair',undefined,stage);
        for(const arm of trial.order) assert.deepEqual(pair[arm],arms[arm][stage]);
        rows.push(pair);
      }
      next++;
    }
  }
  return {rows,next,browser};
}

async function main([base,candidate,mode,dir,n]) {
  const count=Number(n);
  assert.ok(Number.isSafeInteger(count) && count>=0 && !process.env.GL_SMOKE);
  const dirs={off:resolve(base),b:resolve(candidate)};
  const config={event:'config',mode,off:await readBuild(dirs.off,mode),b:await readBuild(dirs.b,mode),dirs,
    node:process.version,os:release(),cpu:cpus()[0]?.model,runner:await digest(new URL('../../../scripts/guest_lifecycle_bench.mjs',import.meta.url))};
  await mkdir(dir,{recursive:true});
  const files=(await readdir(dir)).filter(f=>f.startsWith(mode) && f.endsWith('.jsonl'));
  const load=async file=>(await readFile(join(dir,file),'utf8')).trimEnd().split('\n').map(line=>JSON.parse(line));
  const blocks=[];
  let state=replay(blocks,config);
  while(blocks.length<files.length) {
    const file=name(mode,state.next);
    assert.ok(files.includes(file),`missing ${file} or unexpected shard`);
    blocks.push(await load(file));
    state=replay(blocks,config);
  }
  const {next,browser}=state;
  console.log({mode,next,browser});
  if(count===0) return;
  assert.ok(next+count<=plan.length,'too many trials');
  const file=name(mode,next),path=join(dir,file);
  const stamp=event=>JSON.stringify({time:new Date(),mode,...event})+'\n';
  await writeFile(path,stamp(config),{flag:'wx'});
  const log=entry=>appendFile(path,stamp(entry));
  let version=browser;
  for(const trial of plan.slice(next,next+count)) {
    const arms={};
    for(const arm of trial.order) {
      const record=async entry=>{
        await log({...trial,arm,...entry});
        if(entry.event==='ready') {
          version??=entry.browser;
          assert.equal(entry.browser,version,'browser changed');
        }
      };
      await record({event:'start'});
      arms[arm]=await session(dirs[arm],mode,trial.command,record,config[arm].core);
    }
    for(const stage of stages) await log({...trial,event:'pair',stage,off:arms.off[stage],b:arms.b[stage]});
    console.log(mode,trial.phase,trial.command,trial.index,'paired');
  }
  const full=replay([...blocks,await load(file)],config);
  if(full.next===plan.length) await writeFile(join(dir,`${mode}.summary.json`),JSON.stringify({mode,results:completeReport(full.rows)},null,2)+'\n',{flag:'wx'});
}
if(process.argv[1] && pathToFileURL(resolve(process.argv[1])).href===import.meta.url) await main(process.argv.slice(2));
