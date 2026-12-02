import assert from 'node:assert/strict';
import{readFile,writeFile}from'node:fs/promises';
const r=JSON.parse(await readFile(process.argv[2],'utf8'));
assert.ok(r.readSourceAfterFailure);assert.ok(!r.error);const edit=r.runs.find(x=>x.kind==='edited');assert.ok(edit.error);assert.equal(edit.sourceRoundtrip.source,edit.workload.source);
const readback=edit.sourceAfterFailure;assert.ok(readback&&!edit.sourceDiagnosticError);
const lines=readback.terminal.split('\n');const command=lines.indexOf('/ $ cat /src/main.rs');assert.ok(command>=0);const end=lines.findIndex((line,i)=>i>command&&line.startsWith('/ $ echo SOURCE_READ_'));assert.ok(end>command);
const actual=lines.slice(command+1,end).join('\n')+'\n';assert.equal(actual,edit.workload.source,'VFS source differs from edited source');
const outputLines=edit.terminal.split('\n');assert.ok(outputLines.some(x=>x===r.runs[0].workload.marker));assert.ok(!outputLines.some(x=>x===edit.workload.marker));assert.ok(outputLines.some(x=>x==='/ $'));
const report={status:'confirmed-stale-output-with-edited-vfs-source',sourceSha256:edit.workload.sha256,expectedMarker:edit.workload.marker,observedOldMarker:r.runs[0].workload.marker,sourceReadMethod:readback.method,limitations:['Readback after failure, not synchronized VFS acknowledgment at compile click.','Confirms edited file persisted by readback and stale executable output; does not independently prove mtime root cause.','180s is witness timeout, not execution duration.']};await writeFile(process.argv[3],JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));
