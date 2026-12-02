// Explicit diagnostic bundle intervention, not a source-built release candidate.
import {cp,mkdir,readFile,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const [source,output,threadsArg]=process.argv.slice(2),src=resolve(source),out=resolve(output),threads=Number(threadsArg);
assert.ok([1,4].includes(threads));assert.notEqual(src,out);await mkdir(out);await cp(src,out,{recursive:true});
const file='assets/workspace_sync-BwfNlM32.js',path=join(out,file),before=await readFile(path,'utf8');
const needle='mainLoopThreads:typeof e==`number`&&Number.isFinite(e)&&e>1?Math.min(4,Math.max(2,Math.floor(e/2))):1';assert.equal(before.split(needle).length,2);
const after=before.replace(needle,`mainLoopThreads:${threads}`);await writeFile(path,after);
const sha=x=>createHash('sha256').update(x).digest('hex');await writeFile(join(out,'__analyzer_threads_diagnostic.json'),JSON.stringify({source:src,file,threads,beforeSha256:sha(before),afterSha256:sha(after),scope:'exact frontend experiment only; HC hint remains4, core/cache/lock/readiness unchanged; not release identity'},null,2)+'\n');console.log(out);
