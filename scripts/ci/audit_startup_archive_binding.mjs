import assert from 'node:assert/strict';
import{readFile,writeFile}from'node:fs/promises';
import{pathToFileURL}from'node:url';
import{auditStartupGate}from'./audit_startup_gate.mjs';
export function bindStartupArchive(startupHash,candidateHash,result){
 const parse=s=>{const m=s.trim().match(/^([a-f0-9]{64})\s+\S+$/);assert.ok(m,'invalid archive hash record');return m[1];};
 const archiveSha256=parse(startupHash);
 assert.equal(archiveSha256,parse(candidateHash),'startup and Cargo candidate archives differ');
 return{status:'verified-startup-archive-binding',archiveSha256,startup:auditStartupGate(result),releaseAcceptance:false};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){const [a,b,r,out]=process.argv.slice(2);const report=bindStartupArchive(await readFile(a,'utf8'),await readFile(b,'utf8'),JSON.parse(await readFile(r,'utf8')));await writeFile(out,JSON.stringify(report,null,2)+'\n');console.log(report);}
