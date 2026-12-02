import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
export function auditPublicUiCargo(r){
 assert.ok(!r.error&&!r.failed,'run failed');assert.equal(r.runs.length,4,'four runs required');assert.deepEqual(r.errors,[]);
 const pattern=new RegExp(r.promptPolicy),rows=[];
 const normalize=x=>x.replace(/ \[vfs-shell-debug\] prompt:return tid=ThreadId\(\d+\)$/,'');
 for(const [i,row] of r.runs.entries()){
  assert.equal(row.i,i);assert.equal(row.status,'observed');assert.ok(!row.error);assert.equal(row.exitCode,null);
  const work=row.workload;assert.equal(createHash('sha256').update(work.source).digest('hex'),work.sha256);
  const prior=i%2===0?row:r.runs[i-1];assert.equal(prior.sourceRoundtrip?.source.replaceAll('\r\n','\n'),work.source);
  const base=row.baseline.split('\n'),baseCount=base.filter(x=>x.trim()===work.marker).length;assert.equal(baseCount,row.baselineCount);
  const prompt=base.filter(x=>pattern.test(x)).at(-1);assert.ok(prompt,'baseline prompt missing');
  const witness=row.snapshots.find(s=>{const lines=s.text.split('\n');return s.atMs>=row.browserStartMs&&lines.filter(x=>x.trim()===work.marker).length>baseCount&&lines.slice(lines.findLastIndex(x=>x.trim()===work.marker)+1).some(x=>pattern.test(x)&&normalize(x)===normalize(prompt));});
  assert.ok(witness,'fresh marker followed by same-directory prompt required');
  const commandLine='/ $ cargo run --target wasm32-wasip1';
  const tails=row.snapshots.map(x=>x.text.slice(x.text.lastIndexOf(commandLine))).filter(x=>x.startsWith(commandLine));
  assert.ok(tails.length,'cargo command echo required');
  const finalTail=tails.at(-1),compiling=/^\s*Compiling main v0\.1\.0/m.test(finalTail);
  assert.equal(compiling,i%2===0,`unexpected compilation on run ${i}`);
  assert.ok(!/^error[:\[]|child program not found|Command exited with status: [1-9]/m.test(finalTail),'terminal failure');
  rows.push({kind:row.kind,elapsedMs:row.elapsedMs,witnessMs:witness.atMs-row.browserStartMs,compiling,sourceSha256:work.sha256});
 }
 return {status:'pass',scope:'public UI witness audit only; no private generation/VFS ack or structured success exit',rows};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){const r=JSON.parse(await readFile(process.argv[2],'utf8'));const out=auditPublicUiCargo(r);if(process.argv[3])await writeFile(process.argv[3],JSON.stringify(out,null,2)+'\n');console.log(JSON.stringify(out,null,2));}
