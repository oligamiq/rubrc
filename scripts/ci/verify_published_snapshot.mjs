// Read-only provenance audit; never overwrite the captured public baseline.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import {resolve,sep} from 'node:path';
const [rootArg,manifestArg,output]=process.argv.slice(2),root=resolve(rootArg);
const manifest=JSON.parse(await readFile(manifestArg,'utf8'));
assert.equal(manifest.status,'captured');
const r={startedAt:new Date().toISOString(),scope:'local public snapshot byte identity plus current public entry/manifest freshness; not fresh verification of every remote payload or external sysroot',resources:[],remote:[]};
try{
 for(const item of manifest.resources){
  const path=resolve(root,item.path);assert.ok(path.startsWith(root+sep));
  const h=createHash('sha256');let bytes=0;for await(const chunk of createReadStream(path)){h.update(chunk);bytes+=chunk.length;}
  const digest=h.digest('hex');assert.equal(bytes,item.bytes);assert.equal(digest,item.sha256,item.path);
  r.resources.push({path:item.path,bytes,sha256:digest});
  if(item.path==='index.html'||/^assets\/index-[^/]+\.js$/.test(item.path)||item.path.endsWith('.wasm.br.json')){
   const url=new URL(item.url);assert.equal(url.origin,'https://rubrc.pages.dev');
   const response=await fetch(url,{signal:AbortSignal.timeout(60000)});assert.equal(response.status,200);
   const body=Buffer.from(await response.arrayBuffer());const sha256=createHash('sha256').update(body).digest('hex');
   r.remote.push({url:url.href,status:response.status,sha256,matches:sha256===item.sha256,etag:response.headers.get('etag')});
   assert.equal(sha256,item.sha256,`published resource changed: ${url}`);
  }
 }
 assert.ok(r.remote.some(x=>new URL(x.url).pathname==='/'));
 assert.ok(r.remote.some(x=>/\/assets\/index-.*\.js$/.test(new URL(x.url).pathname)));
 r.status='verified';
}catch(e){r.status='failed';r.error=String(e);process.exitCode=1;}
finally{r.finishedAt=new Date().toISOString();await writeFile(output,JSON.stringify(r,null,2)+'\n');console.log({status:r.status,local:r.resources.length,remote:r.remote.length,error:r.error});}
