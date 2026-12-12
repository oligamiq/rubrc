import {spawnSync} from 'node:child_process';
import {readFile,readdir,cp,mkdir,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {finalizeVfsAsset,digest} from '../finalize_vfs_asset.mjs';
const [previewArg,coreArg,outArg]=process.argv.slice(2);if(!outArg)throw Error('usage: prepare_frontend_pair preview core new-output');
const preview=resolve(previewArg),core=resolve(coreArg),out=resolve(outArg);await mkdir(out);
const {inspectMemory}=await import('./restore_cache_diagnostic.mjs');
const memory=await inspectMemory(core);
const limitsPath='page/src/worker_process/vfs_bindings/memory_limits.ts';
await readFile(limitsPath,'utf8'); // Inspect existing generated input before replacing in disposable build checkout.
await writeFile(limitsPath,`// Restored from verified Wasm import section.\nexport const VFS_INITIAL_MEMORY_PAGES = ${memory.initial};\n`);
const workerPath='page/src/worker_process/vfs_bindings/worker.ts';
const worker=await readFile(workerPath,'utf8');
if([...worker.matchAll(/initial:\s*\d+/g)].length!==1)throw Error('ambiguous worker memory size');
await writeFile(workerPath,worker.replace(/initial:\s*\d+/,`initial:${memory.initial}`));
if(process.env.RUBRC_LSP_FAILURE_DIAGNOSTIC==='1'){
 const path='page/src/lsp_protocol.ts',text=await readFile(path,'utf8');
 const needle='throw new Error("invalid LSP Content-Length header");';
 if(text.split(needle).length!==2)throw Error('ambiguous LSP diagnostic insertion');
 await writeFile(path,text.replace(needle,'console.error("[lsp-invalid-header]", JSON.stringify({header:header.slice(0,2048),bufferBytes:this.buffer.length,chunkBytes:bytes.length})); '+needle));
}
const deferred=process.env.RUBRC_DEFER_DOCUMENT_PAIR==='1';
const wire=process.env.RUBRC_SYSROOT_WIRE_PAIR==='1';
const bounded=process.env.RUBRC_PAIR_BOUNDED_BROTLI==='1';
if(bounded&&!wire)throw Error('bounded decoder requires the isolated wire pair');
if(deferred&&wire)throw Error('select one comparison flag');
const sameIndexCore=deferred||wire;
if(wire && await digest('page/src/worker_process/vfs_bindings/vfs.js')!=='1c054b321970ade528428adfa23ece00d7bfac46d78820a9b63d80078f18fdf4')throw Error('wrong index adapter');
const identity=[];
let transport;
const originalCoreSha='1448142480a5d35519f5eb7048e1a4b684cb94ae3bc31ad09ae6bb276a665d25';
for(const mode of ['off','on']){
 const dist=join(out,mode);
 const child=spawnSync('bun',['x','vite','build','--outDir',dist],{cwd:'page',env:{...process.env,NODE_ENV:'production',VITE_RUBRC_LSP_TEST:'1',VITE_RUBRC_RA_SINGLE_PROJECT_INIT:sameIndexCore?'1':mode==='on'?'1':'0',VITE_RUBRC_BOUNDED_CORE_BROTLI:bounded?'1':'0',VITE_RUBRC_SYSROOT_BASE64:wire&&mode==='on'?'1':'0',VITE_RUBRC_RA_DEFER_INITIAL_DOCUMENT:deferred&&mode==='on'?'1':'0'},stdio:'inherit'});
 if(child.status!==0)throw Error('frontend build failed '+mode);
 const verified=await finalizeVfsAsset({source:core,dist});
 await cp(join(preview,'v1'),join(dist,'v1'),{recursive:true});
 for(const name of await readdir(preview))if(name==='rust-src.sqfs'||name==='std-cache.json'||/^std-.*\.salsa\.part-\d+$/.test(name))await cp(join(preview,name),join(dist,name));
 if(sameIndexCore){
   if(verified.sha256!=='68d1d28d62ea6008951bf9c78d9da542a7f5dffe8b15c5fa9887ebcfd4623ef0')throw Error('wrong deferred core');
   const {verifyCoreTransport}=await import('./verify_core_transport.mjs');
   await verifyCoreTransport(join(preview,'assets',`vfs.core-${verified.sha256}.wasm.br.json`),{source:core});
  }
  if(sameIndexCore||verified.sha256===originalCoreSha){
  for(const name of await readdir(join(preview,'assets')))if(name.includes('.wasm.br'))await cp(join(preview,'assets',name),join(dist,'assets',name));
 }else{
  if(!transport){const {prepareCoreTransport}=await import('./prepare_core_transport.mjs');transport=await prepareCoreTransport({source:core,output:verified.output,workDirectory:join(out,'transport')});await writeFile(join(out,'transport.json'),JSON.stringify(transport,null,2)+'\n');}
  for(const name of [transport.manifest.originalFile+'.br.json',...transport.manifest.parts.map(x=>x.file)])await cp(join(transport.workDirectory,name),join(dist,'assets',name));
 }
 const cache=JSON.parse(await readFile(join(dist,'std-cache.json'),'utf8'));
 const cacheParts=[];for(const part of cache.parts){if(!/^std-[a-f0-9]+\.salsa\.part-\d+$/.test(part.file))throw Error('invalid cache part');const actual=await digest(join(dist,part.file));if(actual!==await digest(join(preview,part.file)))throw Error('copied cache mismatch');cacheParts.push({file:part.file,sha256:actual});}
 identity.push({mode,memory,adapterSha:await digest('page/src/worker_process/vfs_bindings/vfs.js'),coreSha:verified.sha256,rustSrcSha:await digest(join(dist,'rust-src.sqfs')),cacheManifestSha:await digest(join(dist,'std-cache.json')),cacheParts});
}
if(JSON.stringify({...identity[0],mode:''})!==JSON.stringify({...identity[1],mode:''}))throw Error('identity mismatch');
await writeFile(join(out,'identity.json'),JSON.stringify({source:process.env.SOURCE_SHA,identity,boundedCoreBrotli:bounded,flag:wire?'VITE_RUBRC_SYSROOT_BASE64':deferred?'VITE_RUBRC_RA_DEFER_INITIAL_DOCUMENT':'VITE_RUBRC_RA_SINGLE_PROJECT_INIT',scope:'same source/dependencies/core/cache; frontend-only flag pair'},null,2));
