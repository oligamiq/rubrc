// Diagnostic only, exact previous producer. Never write into the input directory.
import {cp, readFile, writeFile, mkdir, readdir} from 'node:fs/promises';
import {join, resolve, relative} from 'node:path';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';

const sha = data => createHash('sha256').update(data).digest('hex');
const specs = [
  ['index-BL5Yd9ff.js','6e3bd638aad2ffe105014b3445eec836daa1c50296851a7b0b217b3ad28fb024',
   'return{chunk:Array.from(t)}', 'return{chunk:t.toBase64()}'],
  ['thread_spawn-Dj6oIf18.js','f9452811421f251d8f04d5bc4bfb4b635b660bee2b766d0c4296a3fc04bacf8b',
   'xn(c(0,{name:`sysrootReadArchiveChunk`,args:{chunk_len:t}})?.chunk)',
   'Uint8Array.fromBase64(c(0,{name:`sysrootReadArchiveChunk`,args:{chunk_len:t}})?.chunk,{lastChunkHandling:"strict"})'],
  ['util_cmd-DBSTXRTV.js','30e836992551cc8390d4a91654fa7d201d096c004e9178d07cdd6fd4155d44de',
   'Cn(l(0,{name:`sysrootReadArchiveChunk`,args:{chunk_len:t}})?.chunk)',
   'Uint8Array.fromBase64(l(0,{name:`sysrootReadArchiveChunk`,args:{chunk_len:t}})?.chunk,{lastChunkHandling:"strict"})'],
];
export async function prepare(identity, destination) {
  assert.equal(identity.archiveSha256,'ed71c26c93fb71342bf2417ab51b12d37ed72b92da93f5bab2ff6e8426da1b0a');
  assert.equal(identity.status,'verified');
  assert.equal(identity.files.length,234);
  const input=identity.root, out=resolve(destination);
  assert.ok(relative(input,out).startsWith('../'));
  await mkdir(out);
  const patches=new Map(specs.map(([file,...values])=>['assets/'+file,values]));
  const changed=[];
  for(const {path,sha256} of identity.files){
    assert.equal(relative(input,join(input,path)),path);
    assert.ok(!path.startsWith('..'));
    const from=join(input,path),to=join(out,path);
    const bytes=await readFile(from);
    assert.equal(sha(bytes),sha256);
    await cp(from,to,{force:false,errorOnExist:true});
    if(patches.has(path)){
      const [expected,needle,replacement]=patches.get(path);
      assert.equal(sha256,expected);
      const code=bytes.toString('utf8');
      assert.equal(code.split(needle).length,2, 'missing or repeated injection anchor');
      const modified=code.replace(needle,replacement);
      await writeFile(to,modified);
      execFileSync(process.execPath,['--input-type=module','--check'],{input:modified});
      assert.equal(sha(await readFile(to)),sha(modified));
      changed.push({path,before:sha256,after:sha(modified),needle,replacement});
    } else assert.equal(sha(await readFile(to)),sha256);
  }
  assert.equal(changed.length,3);
  assert.equal((await readdir(out,{recursive:true,withFileTypes:true})).filter(f=>f.isFile()).length,234);
  return {originalArchive:identity.archiveSha256,changed,unchanged:231,releaseAcceptance:false,
    scope:'diagnostic JS wire substitution on retained archive only; no core or cache change'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const [identity,out,log]=process.argv.slice(2);
  const result=await prepare(JSON.parse(await readFile(identity,'utf8')),out);
  await writeFile(log,JSON.stringify(result,null,2)+'\n',{flag:'wx'});
}
