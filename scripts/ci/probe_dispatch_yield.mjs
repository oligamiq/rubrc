// Old instrumented copy only: single-point perturbation of owner-side task scheduling.
import {cp,readFile,realpath,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
const [parentArg,evidence]=process.argv.slice(2);
const parent=await realpath(parentArg);
const control=join(parent,'on'),alt=join(parent,'channel-b');
const sha=x=>createHash('sha256').update(x).digest('hex');
const identity=JSON.parse(await readFile(join(evidence,'identity.json')));
assert.equal(identity.identity.source,'8c1c928987efa9709100630b13c8bf6ff1c94de6');
const index='assets/index-CQxRsJYX.js';
const src=await readFile(join(control,index),'utf8');
assert.equal(sha(src),'895b2e825438b2020f3c8f507af2fe13af7d88d795b6480b4a3827ce55c05cbf');
const needle='if(this.scanAndClaimReadySlots()){await eU();continue}';
assert.equal(src.split(needle).length,2);
assert.ok(src.includes('function eU(){return new Promise(e=>setTimeout(e,0))}'));
const replacement=`if(this.scanAndClaimReadySlots()){
 await new Promise(resolve=>{
   const {port1,port2}=new MessageChannel();
   port1.onmessage=()=>{port1.close();port2.close();resolve()};
   port2.postMessage(0);
 });continue}`;
const edited=src.replace(needle,replacement);
execFileSync(process.execPath,['--input-type=module','--check'],{input:edited});
await cp(control,alt,{recursive:true,errorOnExist:true,force:false});
assert.equal(await readFile(join(alt,index),'utf8'),src);
await writeFile(join(alt,index),edited);
const workers=identity.patches.filter(p=>p.mode==='on');assert.equal(workers.length,2);
for(const w of workers)assert.equal(sha(await readFile(join(alt,'assets',w.name))),w.after);
await writeFile(join(evidence,'channel-identity.json'),JSON.stringify({index,before:sha(src),after:sha(edited),needle,replacement,workers,releaseAcceptance:false},null,2)+'\n',{flag:'wx'});
// One matched alternative, then a second control. Keep first observed control and all failures.
for(const [source,id] of [[alt,'channel-b'],[control,'timer-repeat']]){
 const out=join(evidence,id);
 // The diagnostic owns its output directory and requires it not to exist.
 execFileSync(process.execPath,['scripts/ci/measure_startup_diagnostic.mjs',source,out],{stdio:'inherit',env:{...process.env,RUBRC_DIAGNOSTIC_MEMORY_GUARD:'1',RUBRC_STARTUP_FRESH_EVIDENCE:'1'}});
 const r=JSON.parse(await readFile(join(out,'result.json')));
 assert.equal(r.status,'complete');assert.deepEqual(r.errors,[]);
 assert.equal(r.root,source);
 const readings=r.console.filter(x=>x.text.startsWith('[sysroot-bridge] ')).map(x=>JSON.parse(x.text.slice('[sysroot-bridge] '.length)));
 assert.deepEqual(readings.map(x=>[x.calls,x.encoded,x.bytes]),[[60,60,3887104],[1131,1131,74096640],[60,60,3887104],[1131,1131,74096640]]);
 console.log(id,readings.map(x=>[x.triple,x.readMs,x.elapsedMs]));
}
