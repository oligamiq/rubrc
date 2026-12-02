import {cp,readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join,resolve} from 'node:path';
import assert from 'node:assert/strict';
const [input,output]=process.argv.slice(2),src=resolve(input),out=resolve(output);assert.notEqual(src,out);await mkdir(out);await cp(src,out,{recursive:true});
const changes=[];const sha=t=>createHash('sha256').update(t).digest('hex');
for(const [file,needle] of [
 ['assets/thread_spawn-DVPAiBeQ.js','typeof n==`string`&&xn.has(n)?qt(++o,n,e=>console.debug(`[vfs-stall-trace]`,e),()=>i(e,t)):i(e,t)'],
 ['assets/util_cmd-CKvJJ6V2.js','typeof n==`string`&&Cn.has(n)?Yt(++o,n,e=>console.debug(`[vfs-stall-trace]`,e),()=>i(e,t)):i(e,t)']]){
 const path=join(out,file),before=await readFile(path,'utf8');assert.equal(before.split(needle).length,2);let after=before.replace(needle,'i(e,t)');
 if(file.includes('util_cmd')){
  const block='{d(`after-instantiation`);let e=setInterval(()=>d(`poll`),5e3),t=setTimeout(()=>Br?.(),10*6e4);Br=()=>{clearInterval(e),clearTimeout(t)},Jt({root:u,memory:c.memory,emit:s})}';
  assert.equal(after.split(block).length,2);after=after.replace(block,'');
  assert.equal(after.split('e.start(u),d(`after-vfs-main`),').length,2);after=after.replace('e.start(u),d(`after-vfs-main`),','e.start(u),');
 }
 await writeFile(path,after);changes.push({file,beforeSha256:sha(before),afterSha256:sha(after)});
}
await writeFile(join(out,'__trace_off_diagnostic.json'),JSON.stringify({scope:'exact bundle diagnostic, original core/cache/API unchanged; not source-built release candidate',source:src,changes},null,2)+'\n');console.log(out);
