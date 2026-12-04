import assert from 'node:assert/strict';
import {cp,mkdir,readFile,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {createStartupProtocolTrace} from './startup_protocol_trace.mjs';
const [source,output]=process.argv.slice(2),src=resolve(source),out=resolve(output);
assert.notEqual(src,out);await mkdir(out);await cp(src,out,{recursive:true});
const variant=process.argv[4]??'legacy';
assert.ok(['legacy','index-candidate'].includes(variant),'unknown trace candidate');
const file=variant==='legacy'?'assets/index-B6KbuuWM.js':'assets/index-BL5Yd9ff.js',path=join(out,file),before=await readFile(path,'utf8');
if(variant==='index-candidate')assert.equal(createHash('sha256').update(before).digest('hex'),'6e3bd638aad2ffe105014b3445eec836daa1c50296851a7b0b217b3ad28fb024','unexpected index candidate bundle');
const edits=[
 ['write(e){return this.closed?Promise.reject(Error(`LSP writer is disposed`)):this.sender.write(e)}','write(e){globalThis.__rubrcProtocolTrace.record("send",e);return this.closed?Promise.reject(Error(`LSP writer is disposed`)):this.sender.write(e)}'],
 ['for(let n of this.decoder.push(t))wS(n,this.observeMessage,t=>e(t),e=>this.fireError(e))','for(let n of this.decoder.push(t)){globalThis.__rubrcProtocolTrace.record("receive",n);wS(n,this.observeMessage,t=>e(t),e=>this.fireError(e))}'],
];
let after=before;
for(const [needle,replacement] of edits){assert.equal(after.split(needle).length,2);after=after.replace(needle,replacement);}
after=`globalThis.__rubrcProtocolTrace=(${createStartupProtocolTrace.toString()})(()=>performance.now(),2000);\n`+after;
await writeFile(path,after);
const sha=x=>createHash('sha256').update(x).digest('hex');
await writeFile(join(out,'__protocol_trace_diagnostic.json'),JSON.stringify({source:src,file,beforeSha256:sha(before),afterSha256:sha(after),edits,limit:2000,scope:'instrumented request metadata only; diagnostic timings NOT acceptance; no message/config/readiness changes'},null,2)+'\n');
