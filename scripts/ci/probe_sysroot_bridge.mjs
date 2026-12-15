// Isolated retained build only. Never serve an instrumented copy as a candidate.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {cp,mkdir,readFile,realpath,writeFile} from 'node:fs/promises';
import {join,relative,resolve} from 'node:path';
import {auditStartupGate} from './audit_startup_gate.mjs';
import {verifyCoreTransport} from './verify_core_transport.mjs';
const [pairArg,records,destArg,evidence]=process.argv.slice(2);
const pair=await realpath(pairArg),dest=resolve(destArg);
const sha=s=>createHash('sha256').update(s).digest('hex');
const read=async path=>JSON.parse(await readFile(path,'utf8'));
const save=(name,data)=>writeFile(join(evidence,name),JSON.stringify(data,null,2)+'\n',{flag:'wx'});
const workers=await read(join(records,'workers.json'));
const identity=await read(join(records,'identity.json'));
assert.deepEqual(await read(join(pair,'identity.json')),identity);
assert.equal(identity.source,'8c1c928987efa9709100630b13c8bf6ff1c94de6');
assert.equal(identity.boundedCoreBrotli,true);
assert.ok(relative(pair,dest).startsWith('../'));
await mkdir(dest);await mkdir(evidence);
const patches=[];
for(const mode of ['off','on']){
 const root=join(dest,mode);
 await cp(join(pair,mode),root,{recursive:true,force:false,errorOnExist:true});
 const transport=await verifyCoreTransport(join(root,'assets',`vfs.core-${identity.identity[0].coreSha}.wasm.br.json`));
 assert.equal(transport.decodedSha256,'68d1d28d62ea6008951bf9c78d9da542a7f5dffe8b15c5fa9887ebcfd4623ef0');
 for(const kind of ['util_cmd','thread_spawn']){
  const spec=workers.filter(x=>x.kind===kind&&x.mode===mode);assert.equal(spec.length,1);
  const [{name,sha256,anchor}]=spec;
  assert.match(name,/^(util_cmd|thread_spawn)-[\w-]+\.js$/);
  const path=join(root,'assets',name);
  let js=await readFile(path,'utf8');assert.equal(sha(js),sha256);
  const change=(from,to)=>{assert.equal(js.split(from).length,2,from);js=js.replace(from,()=>to);};
  const start='console.log(`Sysroot fetch start`,{triple:a})';
  change(start,`globalThis.__wireProbe={triple:a,start:performance.now(),calls:0,bytes:0,readMs:0,maxMs:0,histogram:{},encoded:0},${start}`);
  const meta='console.log(`sysrootArchiveGetMeta returned`,t);';
  change(meta,meta+'globalThis.__wireProbe.total=t.data_len;');
  const begin='sysrootReadArchiveChunk:(e,t)=>{';
  assert.equal(js.split(anchor).length,2);
  change(begin,begin+'const __start=performance.now();');
  const end=kind==='util_cmd'?'new Uint8Array(i.memory.buffer).set(r,e>>>0)}}':'new Uint8Array(r.memory.buffer).set(i,e>>>0)}}';
  change(end+',ChildProcess:',end.slice(0,-2)+`;
   const __end=performance.now(),__dt=__end-__start,__s=globalThis.__wireProbe;
   __s.calls++;__s.bytes+=t;__s.histogram[t]=(__s.histogram[t]??0)+1;
   __s.readMs+=__dt;__s.maxMs=Math.max(__s.maxMs,__dt);if(n.chunk_encoding==='base64-v1')__s.encoded++;
   if(__s.total-__s.bytes<=10240){__s.elapsedMs=__end-__s.start;console.info('[sysroot-bridge] '+JSON.stringify(__s));}
  }},ChildProcess:`);
  execFileSync(process.execPath,['--input-type=module','--check'],{input:js});
  await writeFile(path,js);patches.push({mode,name,before:sha256,after:sha(js)});
 }
}
await save('identity.json',{identity,patches,releaseAcceptance:false});
const rows=[];
for(const mode of ['off','on']){
 const path=join(evidence,mode);
 execFileSync(process.execPath,['scripts/ci/measure_startup_diagnostic.mjs',join(dest,mode),path],{stdio:'inherit',env:{...process.env,RUBRC_DIAGNOSTIC_MEMORY_GUARD:'1',RUBRC_STARTUP_FRESH_EVIDENCE:'1'}});
 const r=await read(join(path,'result.json'));
 assert.equal(r.status,'complete');assert.deepEqual(r.errors,[]);
 assert.equal(r.root,await realpath(join(dest,mode)));
 assert.throws(()=>auditStartupGate(r),/instrumented bridge/);
 const marks=r.console.filter(x=>x.text.startsWith('[sysroot-bridge] ')).map(x=>JSON.parse(x.text.slice('[sysroot-bridge] '.length))).filter(x=>x.bytes===x.total);
 assert.deepEqual(marks.map(x=>x.triple),['rust-src','wasm32-wasip1','rust-src','wasm32-wasip1']);
 for(const [i,x] of marks.entries()){
  assert.equal(x.bytes,x.total);assert.ok(x.calls>0&&x.readMs>0&&x.readMs<=x.elapsedMs);
  assert.equal(x.encoded,mode==='on'?x.calls:0);
  assert.equal(Object.entries(x.histogram).reduce((sum,[n,c])=>sum+Number(n)*c,0),x.bytes);
  rows.push({mode,visit:r.visits[Math.floor(i/2)].visit,...x});
 }
 console.log(mode,marks.map(x=>[x.triple,x.calls,x.readMs,x.elapsedMs,x.encoded]));
}
await save('summary.json',{rows,releaseAcceptance:false,scope:'Inclusive worker-side synchronous read time including dispatch, response, validation, and copy. Includes scheduler waits. Not end-to-end or exclusive CPU. Encoded counts requests, not host encodes.'});
