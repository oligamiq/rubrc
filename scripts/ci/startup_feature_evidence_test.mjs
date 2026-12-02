import {test} from 'node:test';
import assert from 'node:assert/strict';
import {auditStartupFeatures} from './startup_feature_evidence.mjs';
const row=(name,type,features)=>({tool:'rustc',status:0,args:['--crate-name',name,'--crate-type',type,'--target','wasm32-wasip1-threads',...features.flatMap(f=>['--cfg',`feature="${f}"`])]});
const fixture=()=>[row('vfs','cdylib',['mutable-file-clock','rustc-worker-entry-reset','waiter-aware-memory-lock']),row('vfs_shell','bin',['sysroot-read-coalescing'])];
test('accept actual complete runtime feature configuration',()=>assert.equal(auditStartupFeatures(fixture()).status,'verified-compiler-features'));
test('reject missing feature, debug logging, failed compile and wrong target',()=>{
 for(const edit of [x=>x.pop(),x=>x[0].args.splice(-2),x=>x[1].args.push('--cfg','feature="debug-log"'),x=>x[0].status=1,x=>x[1].args[5]='native',x=>x[0].args.push('--cfg','feature="workspace-write-mtime"')]){const x=fixture();edit(x);assert.throws(()=>auditStartupFeatures(x));}
});
