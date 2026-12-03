// Restore immutable recorded public bytes on a fresh runner; fail if publication changed.
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve,dirname,sep} from 'node:path';
import {createHash} from 'node:crypto';
const [manifestPath,rootArg,evidencePath]=process.argv.slice(2),root=resolve(rootArg);
const manifest=JSON.parse(await readFile(manifestPath,'utf8'));assert.equal(manifest.status,'captured');
await mkdir(root);const report={startedAt:new Date().toISOString(),resources:[],scope:'exact recorded published resources, no rewriting; external sysroots remain external'};
try{
 for(const item of manifest.resources){
  const url=new URL(item.url);assert.equal(url.origin,'https://rubrc.pages.dev');
  const path=resolve(root,item.path);assert.ok(path.startsWith(root+sep));
  const response=await fetch(url,{signal:AbortSignal.timeout(120000)});assert.equal(response.status,200);
  const bytes=Buffer.from(await response.arrayBuffer());const sha256=createHash('sha256').update(bytes).digest('hex');
  assert.equal(bytes.length,item.bytes);assert.equal(sha256,item.sha256,`published bytes changed: ${url}`);
  await mkdir(dirname(path),{recursive:true});await writeFile(path,bytes,{flag:'wx'});
  report.resources.push({url:url.href,path:item.path,sha256,bytes:bytes.length});
 }
 report.status='restored';
}catch(e){report.status='failed';report.error=String(e);process.exitCode=1;}
finally{report.finishedAt=new Date().toISOString();await writeFile(evidencePath,JSON.stringify(report,null,2)+'\n');console.log({status:report.status,count:report.resources.length,error:report.error});}
