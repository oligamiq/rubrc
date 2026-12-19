import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {verifyInputs,checkBytes} from './beta4_inputs.mjs';
const base=JSON.parse(readFileSync(new URL('beta3_inventory.json',import.meta.url)));
const cores={single:'1'.repeat(64),multi:'2'.repeat(64)};
const candidate={meta:{...base.meta,release:'2.0.0-beta.4',sourceSha:'a'.repeat(40),coreSha256ByMode:cores},lifecycle:'b',native:'1',shell:'1',trace:'0',test:'0',drains:{single:1,multi:1},random:{cases:25,mismatches:[]},
 files:{...base.files,'shell-guest.wasm':{bytes:2,sha256:'d'.repeat(64)},...Object.fromEntries(Object.entries(cores).map(([m,h])=>[`assets/vfs.core-${m}-${h}.wasm.br.json`,{bytes:12,sha256:'3'.repeat(64)}]))}};
test('accept two distinct production identities only',()=>{
 assert.doesNotThrow(()=>verifyInputs(base,candidate));
 for(const change of [{lifecycle:'off'},{lifecycle:'b-probe'},{native:'0'},{shell:'0'},{trace:'1'},{test:'1'},{random:{cases:0,mismatches:[]}},{drains:{single:1,multi:0}},{meta:{...candidate.meta,coreSha256ByMode:base.meta.coreSha256ByMode}},{files:base.files}]) assert.throws(()=>verifyInputs(base,{...candidate,...change}));
});
test('reject modified historical manifest, legacy page or same-length byte change',()=>{
 const changed=structuredClone(base);changed.files['index.html'].bytes++;
 assert.throws(()=>verifyInputs(changed,candidate));
 const missing=structuredClone(candidate);delete missing.files['v1/index.html'];assert.throws(()=>verifyInputs(base,missing));
 const data=readFileSync(new URL('beta3_headers',import.meta.url));
 checkBytes('_headers',data,base.files);data[0]^=1;assert.throws(()=>checkBytes('_headers',data,base.files));
});
