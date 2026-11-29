// Rebuild the actual production loader's Brotli transport when core bytes change.
import {createReadStream,createWriteStream} from 'node:fs';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {pipeline} from 'node:stream/promises';
import {createBrotliCompress,createBrotliDecompress,constants} from 'node:zlib';
import {createHash} from 'node:crypto';
import {Writable} from 'node:stream';
import {join,basename} from 'node:path';
export async function prepareCoreTransport({source,output,workDirectory,partSize=24*1024*1024}){
 if(!Number.isSafeInteger(partSize)||partSize<1||partSize>24*1024*1024)throw Error('invalid partSize');
 await mkdir(workDirectory);const packed=join(workDirectory,'core.br');
 await pipeline(createReadStream(source),createBrotliCompress({params:{[constants.BROTLI_PARAM_QUALITY]:4}}),createWriteStream(packed,{flags:'wx'}));
 const hash=createHash('sha256');let originalSize=0;
 await pipeline(createReadStream(source),new Writable({write(b,e,cb){originalSize+=b.length;hash.update(b);cb();}}));const sourceSha256=hash.digest('hex');
 const decodedHash=createHash('sha256');let decodedSize=0;
 await pipeline(createReadStream(packed),createBrotliDecompress(),new Writable({write(b,e,cb){decodedSize+=b.length;decodedHash.update(b);cb();}}));
 const decodedSha256=decodedHash.digest('hex');if(decodedSize!==originalSize||decodedSha256!==sourceSha256)throw Error('compressed transport differs from selected core');
 const name=basename(output),parts=[];let pending=Buffer.alloc(0),index=0,compressedSize=0;
 async function emit(bytes){const file=`${name}.br.part-${String(index++).padStart(3,'0')}`;await writeFile(join(workDirectory,file),bytes,{flag:'wx'});parts.push({file,size:bytes.length});compressedSize+=bytes.length;}
 for await(const chunk of createReadStream(packed)){pending=Buffer.concat([pending,chunk]);while(pending.length>=partSize){await emit(pending.subarray(0,partSize));pending=pending.subarray(partSize);}}
 if(pending.length)await emit(pending);
 const manifest={version:1,encoding:'br',originalFile:name,originalSize,compressedSize,parts};
 await writeFile(join(workDirectory,`${name}.br.json`),JSON.stringify(manifest,null,2)+'\n',{flag:'wx'});
 return {manifest,sourceSha256,decodedSha256,decodedSize,workDirectory,quality:4,scope:'diagnostic regenerated transport; compression timings NOT baseline comparable'};
}
