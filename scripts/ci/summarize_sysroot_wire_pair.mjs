import assert from 'node:assert/strict';
import {readFile,realpath,writeFile,readdir} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {auditFreshVisits} from './audit_fresh_startup.mjs';

const [dir, pair] = process.argv.slice(2);
const load = async (...path) => JSON.parse(await readFile(join(...path),'utf8'));
const identity = await load(dir,'identity.json');
assert.deepEqual(identity,await load(pair,'identity.json'));
assert.equal(identity.flag,'VITE_RUBRC_SYSROOT_BASE64');
assert.deepEqual(identity.identity.map(x=>x.mode),['off','on']);
const [off,on] = identity.identity;
assert.deepEqual({...off,mode:'on'},on);
assert.equal(off.coreSha,'68d1d28d62ea6008951bf9c78d9da542a7f5dffe8b15c5fa9887ebcfd4623ef0');
const workers=[];
for (const kind of ['thread_spawn','util_cmd']) {
  const code=[];
  for (const mode of ['off','on']) {
    const assets=join(pair,mode,'assets');
    const names=(await readdir(assets)).filter(x=>x.startsWith(kind+'-')&&x.endsWith('.js'));
    assert.equal(names.length,1);
    const text=await readFile(join(assets,names[0]),'utf8');
    if(kind==='util_cmd' && identity.boundedCoreBrotli){
      assert.ok(text.includes('incomplete Brotli stream') && text.includes('unconsumed Brotli input'), 'bounded decoder missing');
    }
    const request=/sysrootReadArchiveChunk:\(e,t\)=>\{let n=Jt\(t,!([01])\)/g;
    const matches=[...text.matchAll(request)];
    assert.equal(matches.length,1);
    assert.equal(matches[0][1],mode==='off'?'1':'0');
    workers.push({mode,file:names[0],sha256:createHash('sha256').update(text).digest('hex'),request:matches[0][0]});
    code.push(text.replace(request,'<request>'));
  }
  // util_cmd embeds the fingerprinted thread worker URL.
  const normalized=code.map(s=>s.replace(/thread_spawn-[\w-]+\.js/g,'<thread>'));
  assert.ok(normalized[0]===normalized[1],`unexplained ${kind} change`);
}
const order=['1-off','2-on','3-on','4-off'];
const sessions=[];
for (const arm of order){
  const result=await load(dir,arm,'result.json');
  const mode=arm.split('-')[1];
  assert.equal(result.root,await realpath(join(pair,mode)));
  assert.ok(Date.parse(result.finishedAt)>Date.parse(result.startedAt));
  if(sessions.length){
    assert.equal(result.browser,sessions[0].browser);
    assert.ok(Date.parse(result.startedAt)>=Date.parse(sessions.at(-1).finishedAt));
  }
  const {gate,witnesses}=auditFreshVisits(result);
  const marks=result.console.filter(x=>x.text.startsWith('[startup-sysroot] ')).map(x=>JSON.parse(x.text.slice(18)));
  assert.deepEqual(marks.map(x=>x.kind),['rust-src','target-sysroot','rust-src','target-sysroot']);
  const visits=result.visits.map((v,i)=>{
    const ms=phase=>v.phases.find(p=>p.phase===phase).ms;
    const installMs=ms('analyzer-initializing')-ms('sysroots-loading');
    const readyGapMs=marks[2*i+1].epochMs-marks[2*i].epochMs;
    assert.ok(installMs>0&&readyGapMs>=0);
    return {visit:v.visit,installMs,readyGapMs,readyMs:v.readyMs,endToEndMs:v.endToEndMs,overBudget:v.endToEndMs>30000};
  });
  sessions.push({arm,mode,browser:result.browser,startedAt:result.startedAt,finishedAt:result.finishedAt,visits,gate,witnesses});
}
const summary={};
for(const visit of ['cold','reload']){
  summary[visit]={};
  for(const field of ['endToEndMs','readyGapMs','installMs']){
    const median=mode=>{
      const values=sessions.filter(x=>x.mode===mode).map(x=>x.visits.find(v=>v.visit===visit)[field]);
      assert.equal(values.length,2);
      return (values[0]+values[1])/2;
    };
    const off=median('off'),on=median('on');
    summary[visit][field]={off,on,deltaMs:on-off};
  }
}
const overBudget=sessions.flatMap(x=>x.visits).filter(v=>v.overBudget).length;
await writeFile(join(dir,'summary.json'),JSON.stringify({identity,workers,sessions,summary,overBudget,releaseAcceptance:false,
 scope:'Local previous-core source build only. Two observations per mode and visit. Sampled phase and ready-mark gaps are not exclusive transfer durations. Does not replace failed bundled probe.'},null,2)+'\n');
console.log({summary:JSON.stringify(summary),overBudget});
