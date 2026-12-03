import{test}from'node:test';import assert from'node:assert/strict';import{auditSysrootIndex}from'./audit_impl_index_sysroot.mjs';
const valid={log:`[impl-index-sysroot] warm crate=core ms=10
[impl-index-sysroot] warm crate=alloc ms=4
[impl-index-sysroot] warm crate=std ms=8
[impl-index-sysroot] encoded bytes=100 ms=3
[impl-index-sysroot] decoded ms=2
[impl-index-sysroot] verified crates=3 indexes_equal=true index_executions=0 reuse_ms=1
\tExit status: 0
`,hashText:'a'.repeat(64)+'  ../native-sysroot-cache.bin\n',bytesText:'150\n'};
test('complete native evidence accepted without browser claim',()=>{const r=auditSysrootIndex(valid);assert.equal(r.crates,3);assert.equal(r.payloadBytes,100);assert.equal(r.releaseAcceptance,false);});
test('incomplete, inconsistent, failed and duplicate evidence rejected',()=>{for(const log of [valid.log.replace('crate=std','crate=test'),valid.log.replace('crates=3','crates=4'),valid.log.replace('index_executions=0','index_executions=1'),valid.log.replace('Exit status: 0','Exit status: 1'),valid.log+'[impl-index-sysroot] warm crate=core ms=1\n',valid.log+'Error: unsupported impl index key\n',valid.log+valid.log])assert.throws(()=>auditSysrootIndex({...valid,log}));for(const change of [{hashText:'bad'},{bytesText:'90'},{bytesText:'NaN'}])assert.throws(()=>auditSysrootIndex({...valid,...change}));});
