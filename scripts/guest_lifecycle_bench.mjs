// Local, uninstrumented Native EH off vs B. No test handles in public builds.
import assert from 'node:assert/strict';
import {mkdir, readFile, readdir, stat, writeFile, appendFile} from 'node:fs/promises';
import {cpus, release} from 'node:os';
import {resolve, join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {digest} from './finalize_vfs_asset.mjs';
import {startBrowserStaticServer, closeBrowserStaticServer} from './lsp_browser_static_server.mjs';

const commands = ['check','build','run','metadata'];
const stages = ['cold','warm','edit','error','fixed'];
const markers = {cold:'GL_FIRST',warm:'GL_FIRST',edit:'GL_SECOND',fixed:'GL_FIXED'};
const ordered = list => list.slice().sort((a,b)=>a-b);
function quantile(sorted, p) {
  const x = p*(sorted.length-1), i = Math.floor(x);
  return sorted[i] + (sorted[Math.ceil(x)]-sorted[i])*(x-i);
}
function ci(values) {
  const sorted = ordered(values);
  return [quantile(sorted,0.025),quantile(sorted,0.975)];
}
function compare(pairSet, p, floor, fraction) {
  const off = quantile(ordered(pairSet.map(pair=>pair[0])),p);
  const b = quantile(ordered(pairSet.map(pair=>pair[1])),p);
  const delta = b-off, budget = Math.max(floor,off*fraction);
  return {off,b,delta,budget,margin:delta-budget};
}

// Resample whole matched trials, not independent arm distributions. Recompute
// each draw's absolute/relative budget, including near the 100ms crossover.
export function analyze(pairs) {
  for (const pair of pairs) assert.ok(Array.isArray(pair) && pair.length===2 &&
    [pair[0],pair[1]].every(value=>Number.isFinite(value) && value>0),'invalid timing pair');
  const count = pairs.length;
  if (count<30) return {count,verdict:'inconclusive'};
  let seed=0x67ab2401;
  const draw = () => {
    seed = (Math.imul(1664525,seed)+1013904223)>>>0;
    return pairs[Math.floor(seed/2**32*count)];
  };
  const metrics = [['median',0.5,1,0.01],['p95',0.95,3,0.03]];
  const samples = metrics.map(()=>({deltas:[],margins:[]}));
  for (let i=0;i<5000;i++) {
    const sample = Array.from({length:count},draw);
    for (const [j,[,p,floor,fraction]] of metrics.entries()) {
      const {delta,margin} = compare(sample,p,floor,fraction);
      samples[j].deltas.push(delta);
      samples[j].margins.push(margin);
    }
  }
  const differences = ordered(pairs.map(([a,b])=>b-a));
  const result = {count,pairedMedian:quantile(differences,0.5),
    pairedIQR:quantile(differences,0.75)-quantile(differences,0.25),verdict:'pass'};
  for (const [j,[name,p,floor,fraction]] of metrics.entries()) {
    const marginCI = ci(samples[j].margins);
    const observed = compare(pairs,p,floor,fraction);
    result[name] = {...observed,deltaCI:ci(samples[j].deltas),marginCI};
    if (marginCI[0]>0 && observed.margin>0) result.verdict='investigate';
    else if ((marginCI[1]>0 || observed.margin>0) && result.verdict==='pass') result.verdict='inconclusive';
  }
  return result;
}
export const assess = pairs => analyze(pairs).verdict;

export function schedule() {
  const trials=[];
  for (let i=0;i<40;i++) for (const command of commands) {
    trials.push({phase:i<10?'pilot':'measure',index:i<10?i:i-10,command,
      order:i%2?['b','off']:['off','b']});
  }
  return trials;
}

export function summarize(rows) {
  const groups = new Map(), seen = new Set();
  for (const {mode,command,stage,phase,index,off,b} of rows) {
    assert.ok(['single','multi'].includes(mode) && mode===rows[0].mode,'mixed or invalid layout');
    assert.ok(commands.includes(command) && stages.includes(stage) && ['pilot','measure'].includes(phase));
    assert.ok(Number.isSafeInteger(index) && index>=0);
    const key=`${command}:${stage}`, id=`${phase}:${index}:${key}`;
    assert.ok(!seen.has(id),'duplicate pair');
    seen.add(id);
    assert.ok(off && b,'incomplete trial');
    const child = command==='run' && stage!=='error';
    const metrics = child?['cargo','terminal','child']:['cargo','terminal'];
    for (const metric of metrics) for (const arm of [off,b]) {
      assert.ok(Number.isFinite(arm[metric]) && arm[metric]>0,'incomplete timing');
    }
    if (phase==='pilot') continue;
    if (!groups.has(key)) groups.set(key,Object.fromEntries(metrics.map(m=>[m,[]])));
    for (const metric of metrics) groups.get(key)[metric].push([off[metric],b[metric]]);
  }
  return Object.fromEntries([...groups].map(([key,metrics])=>[key,
    Object.fromEntries(Object.entries(metrics).map(([m,pairs])=>[m,analyze(pairs)]))]));
}

export function completeReport(rows) {
  const plan = schedule();
  assert.equal(rows.length,plan.length*stages.length,'missing or extra pairs');
  for (const [i,row] of rows.entries()) {
    const {phase,index,command,order,stage} = row;
    const expected = plan[Math.floor(i/stages.length)];
    assert.deepEqual({phase,index,command,order,stage},
      {...expected,stage:stages[i%stages.length]},'unexpected pair schedule');
  }
  return summarize(rows);
}

export function intervals({start,begin,end,prompt,childStart,childEnd},expectChild) {
  assert.ok([start,begin,end,prompt].every(Number.isFinite) && start<=begin && begin<end && end<=prompt,'bad foreground boundaries');
  let child=0;
  if (expectChild) {
    assert.ok(begin<=childStart && childStart<childEnd && childEnd<=end,'missing/out-of-order child');
    child=childEnd-childStart;
  } else assert.ok(childStart===undefined && childEnd===undefined,'unexpected generated program');
  assert.ok(end-begin>child);
  return {cargo:end-begin-child,child,terminal:prompt-start};
}

export function checkBuilds(off,b,mode) {
  assert.ok(['single','multi'].includes(mode));
  for (const [variant,arm] of Object.entries({off,b})) {
    assert.equal(arm.mode,mode);
    assert.equal(arm.variant,variant);
    assert.equal(arm.native,1);
    assert.equal(arm.probe,false);
    assert.match(arm.core,/^[a-f0-9]{64}$/);
    assert.ok(arm.inputs?.guests && arm.inputs.frontend);
  }
  assert.notEqual(off.core,b.core,'identical builds');
  assert.deepEqual(off.inputs,b.inputs,'unmatched inputs');
}

export function verifyOutput(command,stage,text) {
  assert.match(text,/ \$ $/);
  assert.equal(text.split(' $ ').length,2,'duplicate prompt');
  if (command!=='run') assert.doesNotMatch(text,/GL_(?:FIRST|SECOND|FIXED)/);
  assert.doesNotMatch(text,/@gl |panicked at|RuntimeError:|memory access out of bounds|Reload required|Interrupted/);
  // metadata describes the project even when main.rs has a type error.
  if (stage==='error' && command!=='metadata') {
    assert.match(text,/E0308/);
    assert.match(text,/Command exited with status: 101/);
    assert.doesNotMatch(text,/GL_(FIRST|SECOND|FIXED)|Running `target/);
    return;
  }
  assert.doesNotMatch(text,/Command exited with status:|E0308/);
  if (command==='metadata') {
    const metadata = JSON.parse(text.split(/\r?\n/).find(line=>line.startsWith('{') && line.includes('"workspace_root"')));
    assert.ok(metadata.packages?.length && metadata.workspace_root);
  } else {
    assert.match(text,/Finished\s/);
    if (command==='run') assert.deepEqual(text.match(/GL_(?:FIRST|SECOND|FIXED)/g),[markers[stage]]);
  }
}

export async function readBuild(dist,mode) {
  const build=await inspectBuild(dist,mode);
  const trace=build.inputs.configuration.filter(line=>line.startsWith('measurementTrace='));
  assert.deepEqual(trace,['measurementTrace=0'],'measurementTrace must be explicitly disabled for timing');
  return build;
}

// Diagnostics can inspect archived traced UIs; measurements must use readBuild.
export async function inspectBuild(dist,mode) {
  const lines=(await readFile(join(dist,`${mode}.inputs`),'utf8')).trim().split('\n');
  const take = name => {
    const entries=lines.filter(l=>l.startsWith(`${name}=`));
    assert.equal(entries.length,1,`missing or duplicate ${name}`);
    return entries[0].slice(name.length+1);
  };
  const core=take('core'), variant=take('variant');
  assert.match(core,/^[0-9a-f]{64}$/);
  const file=join(dist,'assets',`vfs.core-${mode}-${core}.wasm`);
  assert.equal(await digest(file),core,'changed core');
  const assets={};
  for (const name of (await readdir(dist)).sort()) {
    if (/^(std-|rust-src\.sqfs$|local-target\.vfsbr$|shell-guest\.wasm$)/.test(name)) {
      assets[name]=await digest(join(dist,name));
    }
  }
  for (const name of ['std-cache.json','rust-src.sqfs','local-target.vfsbr','shell-guest.wasm']) assert.ok(assets[name]);
  const inputs={frontend:take('frontend'),guests:lines.find(l=>l.endsWith('  guests.sha256')),
    configuration:lines.filter(l=>!/^(variant|core)=/.test(l)),assets};
  return {mode,variant,native:Number(take('native')),probe:variant.endsWith('probe'),core,bytes:(await stat(file)).size,inputs};
}

// Runs inside the page, on the existing JS side of the foreground/child bridge.
// End timestamps come from the events themselves, never from Puppeteer polling.
function installTimer() {
  const runtime=window.__guestRuntime, owner=window.__guestCallbacks;
  const handle=owner.handle.bind(owner), terminal=runtime.terminal;
  const write=terminal.write.bind(terminal), decoder=new TextDecoder();
  owner.handle = message => {
    const sample=window.__timing;
    if (!sample) return handle(message);
    const {name,args}=message;
    if (name==='childProcessExecution' && args.session_id===0) {
      const key=args.active===1?'begin':'end';
      if (sample[key]!==undefined || (key==='end' && sample.run!==args.run_id)) sample.invalid=true;
      sample.run=args.run_id;
      sample[key]=performance.now();
    }
    if (name==='childProcessRun') {
      if (sample.childStart!==undefined) sample.invalid=true;
      sample.childStart=performance.now();
      const response=handle(message);
      void Promise.resolve(response).then(()=>{sample.childEnd=performance.now();},()=>{sample.invalid=true;});
      return response;
    }
    return handle(message);
  };
  terminal.write=(id,bytes,err)=>{
    const sample=window.__timing;
    if (id===0 && sample) {
      sample.text+=decoder.decode(bytes,{stream:true});
      if (sample.text.endsWith(' $ ')) {
        if (sample.prompt!==undefined) sample.invalid=true;
        sample.prompt=performance.now();
      }
    }
    return write(id,bytes,err);
  };
  return {generation:runtime.generation,layout:terminal.out(0).match(/Wasm memory: [^\r\n]+/g)?.at(-1)};
}

async function edit(page,stage) {
  if (stage==='warm') return;
  const content=stage==='error'?'fn main(){let _: i32 = "bad";}\n':`fn main(){println!("${markers[stage]}");}\n`;
  const index=await page.evaluate(content=>{
    const api=window.__rubrcLspTest, index=api.vfsWrites.length;
    api.model.setValue(content);
    return index;
  },content);
  await page.waitForFunction((content,index)=>window.__rubrcLspTest.vfsWrites.slice(index)
    .some(w=>w.path==='/src/main.rs' && w.content===content),{timeout:20000},content,index);
}

// Called only after the original gate has already failed. Keep stderr separate
// from stdout, including the byte count immediately before an allocator panic.
export function failureDetails(host=window,ui=document.body.innerText) {
  const runtime=host.__guestRuntime;
  return {tail:host.__timing?.text.slice(-560),phase:runtime?.phase,
    startup:host.__rubrcLspTest?.startup,terminal:runtime?.terminal?.out(0)?.slice(-480),
    stderr:runtime?.terminal?.error?.(0)?.slice(-3000),ui:ui.slice(-1800)};
}

export async function session(dist,mode,command,record,expectedCore) {
  assert.ok(commands.includes(command) && ['single','multi'].includes(mode));
  const {default:puppeteer}=await import('puppeteer');
  const server=await startBrowserStaticServer({rootDirectory:resolve(dist),port:0});
  const errors=[], requests=[], samples={}, startupLog=[];
  const onStartup=m=>{
    const text=m.text();
    if (m.type()==='error' || /stdlib-cache|panicked|allocation|guest trap/i.test(text)) {
      if (startupLog.length===24) startupLog.shift();
      startupLog.push(text.slice(-2048));
    }
  };
  let browser,page,stage='startup';
  try {
    browser=await puppeteer.launch({headless:true,protocolTimeout:180000,
      args:['--no-sandbox','--disable-dev-shm-usage','--disk-cache-size=1048576']});
    page=await browser.newPage();
    page.on('pageerror',e=>errors.push(String(e)));
    if (process.env.GL_SMOKE==='1') {
      page.on('console',m=>{
        if (m.type()==='error' || /Wasm memory|Failed|startup-sysroot|panic|trap|unreachable/i.test(m.text())) console.error(m.type(),m.text().slice(-500));
      });
      page.on('requestfailed',r=>console.error('failed request',r.url().slice(0,180),r.failure()));
    }
    page.on('request',r=>{
      const path=new URL(r.url()).pathname;
      if (/vfs\.core-.*\.wasm$/.test(path)) requests.push(path.split('/').at(-1));
    });
    await page.evaluateOnNewDocument(()=>{
      const fetch=window.fetch.bind(window);
      window.fetch=(url,init)=>fetch(String(url).endsWith('/v0.2.1/wasm32-wasip1.tar.br')?'/local-target.vfsbr':url,init);
    });
    page.on('console',onStartup);
    await page.goto(`http://127.0.0.1:${server.address().port}/?memory=${mode}`,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.__rubrcLspTest?.ready && window.__guestRuntime?.phase==='ready',{timeout:120000});
    page.off('console',onStartup);
    const info=await page.evaluate(installTimer);
    await record({event:'ready',...info,browser:await browser.version(),requests});
    assert.ok(info.layout?.includes(`${mode} (${mode==='single'?1:6} shared)`) && !info.layout.includes('warning:'),'layout fallback');
    if (expectedCore) assert.deepEqual([...new Set(requests)],[`vfs.core-${mode}-${expectedCore}.wasm`]);
    for (stage of stages) {
      await edit(page,stage);
      const line=command==='metadata'?'cargo metadata --format-version 1 --no-deps':`cargo ${command}`;
      await page.evaluate(line=>{
        window.__timing={text:'',start:performance.now()};
        return window.__guestRuntime.inputTerminal(0,line+'\r');
      },line);
      await page.waitForFunction(()=>window.__timing.prompt!==undefined || window.__guestRuntime.phase!=='ready',{timeout:120000});
      const {text,...marks}=await page.evaluate(()=>{
        const sample=window.__timing;
        window.__timing=undefined;
        return {...sample,generation:window.__guestRuntime.generation,phase:window.__guestRuntime.phase};
      });
      await record({event:'sample',stage,line,marks,tail:text.slice(-360)});
      assert.equal(marks.generation,info.generation);
      assert.equal(marks.phase,'ready');
      assert.ok(!marks.invalid,'overlapping or repeated events');
      assert.deepEqual(errors,[]);
      verifyOutput(command,stage,text);
      samples[stage]=intervals(marks,command==='run' && stage!=='error');
    }
    return samples;
  } catch (error) {
    const details=await page?.evaluate(failureDetails).catch(()=>undefined);
    await record({event:'failed',stage,reason:String(error),errors,requests,details,startupLog});
    throw error;
  } finally {
    try { await browser?.close(); } finally { await closeBrowserStaticServer(server); }
  }
}

async function main([base,candidate,mode,out]) {
  assert.ok(base && candidate && out && ['single','multi'].includes(mode),
    'usage: node scripts/guest_lifecycle_bench.mjs BASE_DIST B_DIST MODE OUT');
  const dirs={off:resolve(base),b:resolve(candidate)};
  const off=await readBuild(dirs.off,mode), b=await readBuild(dirs.b,mode);
  checkBuilds(off,b,mode);
  await mkdir(out,{recursive:true});
  const file=join(out,`${mode}.jsonl`), summary=join(out,`${mode}.summary.json`);
  const log=event=>appendFile(file,JSON.stringify({time:new Date(),mode,...event})+'\n');
  const rows=[];
  await writeFile(file,JSON.stringify({event:'config',time:new Date(),mode,off,b,dirs,
    node:process.version,os:release(),cpu:cpus()[0]?.model,runner:await digest(new URL(import.meta.url))})+'\n',{flag:'wx'});
  for (const trial of schedule()) {
    const arms={};
    for (const arm of trial.order) {
      const record=entry=>log({...trial,arm,...entry});
      await record({event:'start'});
      arms[arm]=await session(dirs[arm],mode,trial.command,record,arm==='b'?b.core:off.core);
    }
    for (const stage of stages) {
      const row={mode,...trial,stage,off:arms.off[stage],b:arms.b[stage]};
      rows.push(row);
      await log({event:'pair',...row});
    }
    console.log(mode,trial.phase,trial.command,trial.index,'paired');
  }
  const results=completeReport(rows);
  await writeFile(summary,JSON.stringify({mode,results},null,2)+'\n',{flag:'wx'});
}
if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href===import.meta.url) {
  await main(process.argv.slice(2));
}
