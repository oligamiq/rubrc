// After a failed measurement only: derive a host symbol sidecar, never rewrite
// a measured core. The pinned dev merge preserves VFS definition order while
// renumbering imports. Require one matching raw module and consistent anchors.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {globSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';

export function mapHost(merged,rawModules){
  const targets=new Map(Array.from(merged.matchAll(/^  \(export "([^"]+)" \(func (\d+)\)\)/gm),m=>[m[1],Number(m[2])]));
  const matches=[];
  for(const raw of rawModules){
    const named=new Map(Array.from(raw.matchAll(/^  \(func (\$\S+) \(;(\d+);\)/gm),m=>[m[1],Number(m[2])]));
    const offsets=[];
    for(const [,key,name] of raw.matchAll(/^  \(export "([^"]+)" \(func (\$[^)]+)\)\)/gm)){
      if(targets.has(key) && named.has(name))offsets.push(targets.get(key)-named.get(name));
    }
    if(offsets.length<250 || new Set(offsets).size!==1)continue;
    const offset=offsets[0];
    const functions=Object.fromEntries(Array.from(named,([name,id])=>[id+offset,name]));
    matches.push({anchors:offsets.length,offset,functions});
  }
  assert.equal(matches.length,1,'no unique multi VFS module');
  return matches[0];
}

if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url){
  const stage=process.argv[2];
  const skeleton=path=>execFileSync('wasm-tools',['print','--skeleton',path],{encoding:'utf8',maxBuffer:128*1024*1024});
  const candidates=globSync('target/wasm32-wasip1-threads/**/out/vfs.wasm',{cwd:stage});
  const map=mapHost(skeleton(join(stage,'multi/vfs.core.wasm')),candidates.map(path=>skeleton(join(stage,path))));
  console.log(JSON.stringify(map));
}
