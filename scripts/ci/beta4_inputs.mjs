import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {verifyCoreTransport} from './verify_core_transport.mjs';
const sha=data=>createHash('sha256').update(data).digest('hex');
const raw=fs.readFileSync(new URL('beta3_inventory.json',import.meta.url));
assert.equal(sha(raw),'51f7b6068de4bb09594841e3f10184bf8e651d598044408f5a9caeb3272f4c9c');
const fixed=JSON.parse(raw);
const modes=['single','multi'];
const manifest=(mode,h)=>`assets/vfs.core-${mode}-${h}.wasm.br.json`;
const shared=key=>key.startsWith('v1/') || key==='_headers' || key==='rust-src.sqfs';
const info=bytes=>({bytes:bytes.length,sha256:sha(bytes)});
export function checkBytes(key,data,files){assert.deepEqual(info(data),files[key],key);}
export function verifyInputs(base,candidate){
  assert.deepEqual(base,fixed);
  const {meta,files,random}=candidate;
  assert.equal(meta.release,'2.0.0-beta.4');
  assert.equal(meta.wvlRevision,base.meta.wvlRevision);
  assert.match(meta.sourceSha,/^[a-f0-9]{40}$/);
  assert.notEqual(meta.sourceSha,base.meta.sourceSha);
  for(const [k,v] of Object.entries({lifecycle:'b',native:'1',shell:'1',trace:'0',test:'0',drains:{single:1,multi:1}}))assert.deepEqual(candidate[k],v,k);
  assert.equal(random.cases,25);assert.deepEqual(random.mismatches,[]);
  for(const [key,digest] of Object.entries(base.files))if(shared(key))assert.deepEqual(files[key],digest,key);
  assert.ok(files['shell-guest.wasm']?.bytes>0);
  assert.equal(new Set(Object.values(meta.coreSha256ByMode)).size,2);
  for(const mode of modes){
    const h=meta.coreSha256ByMode[mode];assert.match(h,/^[0-9a-f]{64}$/);
    assert.notEqual(h,base.meta.coreSha256ByMode[mode]);
    assert.ok(files[manifest(mode,h)]);
  }
}
const readJson=file=>JSON.parse(fs.readFileSync(file));
const write=(key,bytes)=>{fs.mkdirSync(path.dirname(key),{recursive:true});fs.writeFileSync(key,bytes,{flag:'wx'});};
async function download(){
  const todo=Object.keys(fixed.files);
  async function next(){
    while(todo.length){
      const key=todo.shift();let bytes;
      if(key==='_headers')bytes=fs.readFileSync(new URL('beta3_headers',import.meta.url));
      else {
        const rel=key.replace(/(^|\/)index\.html$/,'$1').replace(/\.html$/,'');
        const res=await fetch('https://c30985de.rubrc.pages.dev/'+rel,{redirect:'error',signal:AbortSignal.timeout(120000)});
        assert.equal(res.status,200,key);
        if(key.endsWith('index.html')){
          assert.equal(res.headers.get('cross-origin-opener-policy'),'same-origin');
          assert.equal(res.headers.get('cross-origin-embedder-policy'),'require-corp');
        }
        bytes=Buffer.from(await res.arrayBuffer());
      }
      checkBytes(key,bytes,fixed.files);write('beta3/'+key,bytes);
    }
  }
  await Promise.all(Array.from({length:5},next));
  console.log('Verified beta.3:',Object.keys(fixed.files).length,'files including local _headers');
}
export function assertProductionJS(key,bytes){
  if(/\.(?:[cm]?js|html)$/.test(key)){
    assert.doesNotMatch(bytes.toString('utf8'),/__b4Child(?:Trace|Ack)/,`diagnostic code in ${key}`);
  }
}
function inventory(root){
  const files={};
  for(const key of fs.readdirSync(root,{recursive:true}).sort()){
    const full=path.join(root,key),st=fs.lstatSync(full);
    if(st.isDirectory())continue;
    assert.ok(st.isFile() && st.size<=26214400,key);
    assert.doesNotMatch(key,/\.(map|log|env|toml)$|__rubrc_measurement|^(_worker|functions)|(^|\/)\.git/);
    const bytes=fs.readFileSync(full);
    if(process.env.BETA4_MODE!=='beta4-child')assertProductionJS(key,bytes);
    files[key]=info(bytes);
  }
  return files;
}
async function build(stage){
  const env=process.env,drains={},cores={},transport={beta3:{},beta4:{}};
  for(const mode of modes){
    const file=`${stage}/${mode}/vfs.core.wasm`,bytes=fs.readFileSync(file);
    const h=cores[mode]=sha(bytes);
    drains[mode]=WebAssembly.Module.imports(new WebAssembly.Module(bytes)).filter(i=>i.name==='[static]child-process.guest-drain').length;
    transport.beta4[mode]=await verifyCoreTransport('beta4/'+manifest(mode,h),{source:file});
    const prev=fixed.meta.coreSha256ByMode[mode];
    transport.beta3[mode]=await verifyCoreTransport('beta3/'+manifest(mode,prev));
    assert.equal(transport.beta3[mode].decodedSha256,prev);
  }
  const meta={version:1,release:'2.0.0-beta.4',sourceSha:env.GITHUB_SHA,buildEpoch:Number(env.BUILD_EPOCH),coreSha256ByMode:cores,coreProducer:'github-actions-wvl-b',coreSourceSha:env.GITHUB_SHA,releaseCommit:null,wvlRevision:fixed.meta.wvlRevision};
  for(const key of ['rubrc-version.json','.rubrc-pages-build.json'])write('beta4/'+key,JSON.stringify(meta,null,2)+'\n');
  const candidate={meta,files:inventory('beta4'),drains,random:readJson('ci-logs/random.json'),lifecycle:env.RUBRC_LIFECYCLE,native:env.RUBRC_NATIVE_EXIT,shell:env.VITE_RUBRC_SHELL_KILL,trace:env.VITE_RUBRC_MEASUREMENT_TRACE,test:env.VITE_RUBRC_LSP_TEST};
  verifyInputs(fixed,candidate);
  write('inputs.json',JSON.stringify({beta3:fixed,beta4:candidate,transport},null,2)+'\n');
}
export function verifyBundle(file){
  const inputs=readJson(file),dir=path.dirname(file);
  verifyInputs(inputs.beta3,inputs.beta4);
  for(const name of ['beta3','beta4']){
    assert.deepEqual(inventory(path.join(dir,name)),inputs[name].files);
    assert.deepEqual(readJson(path.join(dir,name,'rubrc-version.json')),inputs[name].meta);
  }
  assert.equal(sha(fs.readFileSync(path.join(dir,'target.vfsbr'))),'bf29ba33cbf6267c10a1c1838edfff76d19750287159adfa08ab308db922bfdb');
  return inputs;
}
if(import.meta.url===pathToFileURL(process.argv[1]).href){
  const [action,arg]=process.argv.slice(2);
  if(action==='download')await download();
  else if(action==='build')await build(arg);
  else {assert.equal(action,'verify');verifyBundle(arg);}
}
