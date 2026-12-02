// Capture exact same-origin resources observed in public discovery. No rewriting.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve,join,dirname} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const [outArg,evidenceArg,...captures]=process.argv.slice(2),out=resolve(outArg),evidence=resolve(evidenceArg);
await mkdir(out,{recursive:true});const urls=new Set(['https://rubrc.pages.dev/']);
for(const file of captures){const r=JSON.parse(await readFile(file,'utf8'));for(const x of r.responses??[])urls.add(x.url);}
const record={scope:'observed published static resources, no source rewriting; externally hosted sysroot remains external',startedAt:new Date().toISOString(),resources:[],external:[]};
try{
 for(const url of urls){const u=new URL(url);if(u.origin!=='https://rubrc.pages.dev'){record.external.push(url);continue;}
 const response=await fetch(url);assert.equal(response.status,200,url);const bytes=Buffer.from(await response.arrayBuffer());const path=u.pathname==='/'?'index.html':decodeURIComponent(u.pathname.slice(1));const dest=resolve(out,path);assert.ok(dest.startsWith(out+'/'));
 await mkdir(dirname(dest),{recursive:true});await writeFile(dest,bytes);record.resources.push({url,path,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex'),headers:Object.fromEntries(response.headers)});
 }
 const entry=record.resources.find(r=>r.path==='assets/index-CngPy3NA.js');assert.equal(entry?.sha256,'8f5abd14585292f82605c918f518d2cd06897827b6d23b1cd9b186452744bbde','public entry changed since discovery');record.status='captured';
}catch(e){record.status='failed';record.error=String(e);process.exitCode=1;}finally{record.finishedAt=new Date().toISOString();await writeFile(evidence,JSON.stringify(record,null,2)+'\n');}
