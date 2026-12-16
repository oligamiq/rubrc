import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
export function auditRestoreComparison(log){
 assert.doesNotMatch(log,/panicked at|Error:|error:|Command exited with non-zero|Command terminated by signal/);
 assert.match(log,/Exit status: 0(?:\r?\n|$)/);
 const rows=[...log.matchAll(/^\[impl-index-restore-comparison\] visit=(\d+) indexed=(true|false) bytes=(\d+) decode_ms=(\d+) usable_ms=(\d+) crates=(\d+) indexes_equal=true$/gm)].map(m=>({visit:Number(m[1]),indexed:m[2]==='true',bytes:Number(m[3]),decodeMs:Number(m[4]),usableMs:Number(m[5]),crates:Number(m[6])}));
 assert.equal(rows.length,4,'require exactly four ABBA records');
 assert.deepEqual(rows.map(r=>r.visit),[0,1,2,3]);
 assert.deepEqual(rows.map(r=>r.indexed),[false,true,true,false]);
 for(const r of rows){assert.ok(r.bytes>0&&r.crates>=3&&r.usableMs>=r.decodeMs&&r.usableMs>0);assert.equal(r.crates,rows[0].crates);}
 const summary=indexed=>{const group=rows.filter(r=>r.indexed===indexed);assert.equal(group[0].bytes,group[1].bytes);return{bytes:group[0].bytes,decodeMedianMs:(group[0].decodeMs+group[1].decodeMs)/2,usableMedianMs:(group[0].usableMs+group[1].usableMs)/2};};
 const baseline=summary(false),candidate=summary(true);
 return {status:'verified-native-restore-comparison',scope:'same-process host-target unoptimized native ABBA, 2 visits per payload; global interners/cache effects possible; NOT browser acceptance',rows,baseline,candidate,addedBytes:candidate.bytes-baseline.bytes,usableReductionFraction:1-candidate.usableMedianMs/baseline.usableMedianMs,releaseAcceptance:false};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){const r=auditRestoreComparison(await readFile(process.argv[2],'utf8'));await writeFile(process.argv[3],JSON.stringify(r,null,2)+'\n');console.log(r);}
