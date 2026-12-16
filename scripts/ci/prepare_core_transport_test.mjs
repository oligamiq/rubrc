import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {brotliDecompressSync} from 'node:zlib';
import {prepareCoreTransport} from './prepare_core_transport.mjs';
test('actual production transport decodes to selected bytes with bounded parts',async()=>{
 const root=await mkdtemp(join(tmpdir(),'rubrc-transport-')),source=join(root,'source.wasm');
 const bytes=Buffer.from(Array.from({length:9000},(_,i)=>(i*57+i*i)%251));await writeFile(source,bytes);
 const r=await prepareCoreTransport({source,output:join(root,'vfs.core-test.wasm'),workDirectory:join(root,'transport'),partSize:64});
 assert.ok(r.manifest.parts.length>1);assert.equal(r.sourceSha256,r.decodedSha256);assert.equal(r.decodedSize,bytes.length);
 const parts=await Promise.all(r.manifest.parts.map(async(p,i)=>{assert.equal(p.file,`vfs.core-test.wasm.br.part-${String(i).padStart(3,'0')}`);assert.ok(p.size<=64);const b=await readFile(join(r.workDirectory,p.file));assert.equal(b.length,p.size);return b;}));assert.deepEqual(brotliDecompressSync(Buffer.concat(parts)),bytes);
 await assert.rejects(prepareCoreTransport({source,output:'x',workDirectory:r.workDirectory}),/EEXIST/);
});
