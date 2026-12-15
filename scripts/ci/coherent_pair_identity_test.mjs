import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validateCoherentPair,readCoherentPair} from './coherent_pair_identity.mjs';
import {mkdtemp,mkdir,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {brotliCompressSync} from 'node:zlib';
import {createHash} from 'node:crypto';
const arm=mode=>({sourceSha:'a'.repeat(40),wvlRevision:'b'.repeat(40),analyzerSha:'c'.repeat(40),decodedSha256:(mode==='off'?'d':'e').repeat(64),features:'rustc-worker-entry-reset,mutable-file-clock',lockMode:'waiter-aware',batching:mode,assembly:'dev',heapBytes:536870912,finalCoreOptimization:'none',batchingEvidence:{enabled:mode==='on',scalarAccesses:10,acquires:mode==='on'?4:10,elidedAcquires:mode==='on'?6:0,maxBatchOperators:64}});
test('actual transport bytes must match both arm identities before replay',async()=>{
 const root=await mkdtemp(join(tmpdir(),'rubrc-pair-identity-'));
 const metadata={};
 for(const mode of ['off','on']){
  const assets=join(root,mode,'assets');await mkdir(assets,{recursive:true});
  const raw=Buffer.from(`synthetic-${mode}-core`),packed=brotliCompressSync(raw);
  const sha=createHash('sha256').update(raw).digest('hex');
  metadata[mode]={...arm(mode),decodedSha256:sha};
  await writeFile(join(root,mode,'__coherent_batching_candidate.json'),JSON.stringify(metadata[mode]));
  await writeFile(join(assets,'part0'),packed);
  await writeFile(join(assets,`vfs.core-${sha}.wasm.br.json`),JSON.stringify({version:1,encoding:'br',originalSize:raw.length,compressedSize:packed.length,parts:[{file:'part0',size:packed.length}]}));
 }
 assert.equal((await readCoherentPair(root)).off.decodedSha256,metadata.off.decodedSha256);
 await writeFile(join(root,'on','__coherent_batching_candidate.json'),JSON.stringify({...metadata.on,decodedSha256:'f'.repeat(64)}));
 await assert.rejects(readCoherentPair(root),/metadata differs from actual loader bytes/);
 await writeFile(join(root,'on','__coherent_batching_candidate.json'),JSON.stringify(metadata.on));
 await writeFile(join(root,'off','assets','vfs.core-extra.wasm.br.json'),'{}');
 await assert.rejects(readCoherentPair(root),/one loader core manifest/);
});

test('accept only matched coherent dev arms with actual lowering evidence',()=>{
 assert.ok(validateCoherentPair(arm('off'),arm('on')));
 for(const patch of [{sourceSha:'f'.repeat(40)},{features:'rustc-worker-entry-reset,workspace-write-mtime'},{lockMode:'baseline'},{assembly:'release'},{heapBytes:1},{finalCoreOptimization:'O3'},{batching:'off'},{decodedSha256:'d'.repeat(64)},{batchingEvidence:{...arm('on').batchingEvidence,elidedAcquires:0}}]){
  assert.throws(()=>validateCoherentPair(arm('off'),{...arm('on'),...patch}));
 }
});
