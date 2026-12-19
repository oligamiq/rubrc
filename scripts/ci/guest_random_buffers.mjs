// Functional preflight only. Fresh instance, no browser, no filesystem or
// workload. Use a dedicated new page at the same offset in all six memories.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';

const dir=process.argv[2];
const core=new WebAssembly.Module(readFileSync(join(dir,'vfs.core.wasm')));
const descriptors=JSON.parse(readFileSync(join(dir,'memories.json'),'utf8'));
const env=Object.fromEntries(Object.entries(descriptors).map(([k,v])=>[k,new WebAssembly.Memory(v)]));
const imports={env};
let fail=false;
for(const {module,name,kind} of WebAssembly.Module.imports(core)){
  if(kind==='memory')continue;
  assert.equal(kind,'function');
  (imports[module]??={})[name]=name==='[static]wasip1.random-get-import'?(ptr,len)=>{
    if(fail)return 29;
    new Uint8Array(env.memory.buffer,ptr>>>0,len).fill(0x5a);
    return 0;
  }:()=>{throw new Error(`unexpected import: ${module} ${name}`);};
}
const instance=new WebAssembly.Instance(core,imports);
const memories=['memory','memory_1','memory_2','memory_3','memory_4','memory_5'].map(key=>env[key]);
const page=Math.max(...memories.map(m=>m.buffer.byteLength/65536));
const base=page*65536;
for(const m of memories)m.grow(page+1-m.buffer.byteLength/65536);
const buffers=memories.map(m=>new Uint8Array(m.buffer,base,65536));
const targets=['llvm_opt','rustc_opt','lsp_opt','cargo_opt','vfs_shell'];
const mismatches=[];
for(const [i,target] of targets.entries()){
  const get=instance.exports[`__wasip1_vfs_${target}_random_get`];
  for(const [size,error] of [[0,false],[16,false],[5003,false],[65534,false],[32,true]]){
    fail=error;
    for(const bytes of buffers)bytes.fill(0xa5);
    assert.equal(get(base+1,size),error?29:0);
    const changed=[];
    for(const [k,bytes] of buffers.entries()){
      const expected=new Uint8Array(65536).fill(0xa5);
      if(k===i+1 && !error)expected.fill(0x5a,1,1+size);
      if(Buffer.compare(bytes,expected)!==0)changed.push(k);
    }
    if(changed.length)mismatches.push({target,size,error,unexpected:changed});
  }
}
console.log(JSON.stringify({base,targets,cases:25,mismatches}));
assert.equal(mismatches.length,0,'random_get must write only to the calling guest memory');
