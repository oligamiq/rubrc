// Read-only identity check for the bytes actually consumed by the browser loader.
import {createReadStream} from 'node:fs';
import {readFile,stat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createBrotliDecompress} from 'node:zlib';
import {Readable,Writable} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import {dirname,resolve,basename} from 'node:path';
import {pathToFileURL} from 'node:url';

async function digest(stream){
 const hash=createHash('sha256');let size=0;
 await pipeline(stream,new Writable({write(chunk,encoding,done){size+=chunk.length;hash.update(chunk);done();}}));
 return {size,sha256:hash.digest('hex')};
}
export async function verifyCoreTransport(manifestPath,{source}={}){
 const manifest=JSON.parse(await readFile(manifestPath,'utf8'));
 if(manifest.version!==1||manifest.encoding!=='br'||!Array.isArray(manifest.parts)||!manifest.parts.length)throw Error('unsupported transport manifest');
 for(const key of ['originalSize','compressedSize'])if(!Number.isSafeInteger(manifest[key])||manifest[key]<1)throw Error(`invalid ${key}`);
 const seen=new Set();const parts=[];
 for(const part of manifest.parts){
  if(typeof part.file!=='string'||!part.file||basename(part.file)!==part.file||part.file.includes('\\')||['.','..'].includes(part.file)||seen.has(part.file))throw Error('unsafe or duplicate transport part');
  seen.add(part.file);
  if(!Number.isSafeInteger(part.size)||part.size<1)throw Error('invalid transport part size');
  const path=resolve(dirname(manifestPath),part.file);const info=await stat(path);
  if(!info.isFile()||info.size!==part.size)throw Error(`part size mismatch: ${part.file}`);
  parts.push({...part,path});
 }
 if(parts.reduce((n,p)=>n+p.size,0)!==manifest.compressedSize)throw Error('compressed size mismatch');
 const packedHash=createHash('sha256');
 const input=Readable.from((async function*(){for(const part of parts){for await(const chunk of createReadStream(part.path)){packedHash.update(chunk);yield chunk;}}})());
 const decoder=createBrotliDecompress();const decodedHash=createHash('sha256');let decodedSize=0;
 await pipeline(input,decoder,new Writable({write(chunk,encoding,done){decodedSize+=chunk.length;decodedHash.update(chunk);done();}}));
 const decodedSha256=decodedHash.digest('hex');
 if(decodedSize!==manifest.originalSize)throw Error('decoded size mismatch');
 const raw=source?await digest(createReadStream(source)):null;
 if(raw&&(raw.size!==decodedSize||raw.sha256!==decodedSha256))throw Error('raw core differs from browser transport');
 return {manifest:resolve(manifestPath),parts:parts.map(({file,size})=>({file,size})),compressedSize:manifest.compressedSize,compressedSha256:packedHash.digest('hex'),decodedSize,decodedSha256,raw,verifiedAt:new Date().toISOString(),scope:'read-only loader transport identity; not runtime or release acceptance'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const [manifest,source]=process.argv.slice(2);if(!manifest)throw Error('usage: verify_core_transport.mjs manifest [raw-core]');
 console.log(JSON.stringify(await verifyCoreTransport(manifest,{source}),null,2));
}
