// Isolated interval-only diagnostic; full graph proof and semantic gates unchanged.
import assert from 'node:assert/strict';
import {cp,mkdir,readFile,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {createHash} from 'node:crypto';
const [source,output]=process.argv.slice(2),src=resolve(source),out=resolve(output);
assert.notEqual(src,out);await mkdir(out);await cp(src,out,{recursive:true});
const file='assets/index-B6KbuuWM.js',path=join(out,file),before=await readFile(path,'utf8');
const needle='this.graphSleep=n.sleep??(()=>new Promise(e=>setTimeout(e,xY)))';
assert.equal(before.split(needle).length,2);assert.match(before,/xY=5e3/);
const replacement='this.graphSleep=n.sleep??(()=>new Promise(e=>setTimeout(e,500)))';
const after=before.replace(needle,replacement);await writeFile(path,after);
const sha=x=>createHash('sha256').update(x).digest('hex');
await writeFile(join(out,'__graph_poll_diagnostic.json'),JSON.stringify({source:src,file,beforeSha256:sha(before),afterSha256:sha(after),needle,replacement,intervalBeforeMs:5000,intervalAfterMs:500,scope:'frontend interval-only probe; graph labels, timeouts, document reopen, diagnostics and semantic proof unchanged; not release identity'},null,2)+'\n');
