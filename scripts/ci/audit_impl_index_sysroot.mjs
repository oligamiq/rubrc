import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
export function auditSysrootIndex({log,hashText,bytesText}) {
 assert.doesNotMatch(log,/panicked at|Error:|error:|Command exited with non-zero|Command terminated by signal|unsupported impl index key/,'failed sysroot execution');
 const one=p=>{const a=[...log.matchAll(p)];assert.equal(a.length,1,'missing/duplicate evidence');return a[0];};
 const warmed=[...log.matchAll(/^\[impl-index-sysroot\] warm crate=(\S+) ms=(\d+)$/gm)].map(m=>({crate:m[1],ms:Number(m[2])}));
 assert.equal(new Set(warmed.map(x=>x.crate)).size,warmed.length,'duplicate crate warm records');
 for(const crate of ['core','alloc','std'])assert.ok(warmed.some(x=>x.crate===crate),`missing ${crate}`);
 const encoded=one(/^\[impl-index-sysroot\] encoded bytes=(\d+) ms=(\d+)$/gm);
 const decoded=one(/^\[impl-index-sysroot\] decoded ms=(\d+)$/gm);
 const verified=one(/^\[impl-index-sysroot\] verified crates=(\d+) indexes_equal=true index_executions=0 reuse_ms=(\d+)$/gm);
 assert.equal(Number(verified[1]),warmed.length,'warm/verified crate mismatch');
 assert.match(log,/Exit status: 0(?:\r?\n|$)/,'missing successful bounded command exit');
 const hash=hashText.trim().match(/^([a-f0-9]{64})  (.+)$/);assert.ok(hash,'missing output cache SHA');
 assert.match(bytesText.trim(),/^[1-9]\d*$/);const outputBytes=Number(bytesText.trim()),payloadBytes=Number(encoded[1]);
 assert.ok(Number.isSafeInteger(outputBytes)&&payloadBytes>0&&outputBytes>=payloadBytes,'invalid envelope/payload sizes');
 return {status:'verified-native-full-sysroot-index-roundtrip',scope:'host-target unoptimized native diagnostic; NOT Wasm/browser timing or release acceptance',warmed,crates:warmed.length,payloadBytes,outputBytes,outputSha256:hash[1],hashVerification:'producer-recorded SHA syntax checked; cache bytes not downloaded by this auditor',encodeMs:Number(encoded[2]),decodeMs:Number(decoded[1]),reuseMs:Number(verified[2]),indexesEqual:true,indexExecutions:0,releaseAcceptance:false};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){const d=process.argv[2];const r=auditSysrootIndex({log:await readFile(join(d,'full-sysroot.log'),'utf8'),hashText:await readFile(join(d,'native-cache.sha256'),'utf8'),bytesText:await readFile(join(d,'native-cache-bytes.txt'),'utf8')});await writeFile(join(d,'audited-sysroot-summary.json'),JSON.stringify(r,null,2)+'\n');console.log(r);}
