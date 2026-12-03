import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
export const ORDER_PATCH_SHA='fccd199baedc4995c6b45b105c998835dd3e551577f10ff8335d390d389fccb9';
export function auditOrderPatch({patch,base,sha},previous){
 assert.equal(base.trim(),'77f45543eb976e4e7843e78fcd67bd837acac6bd');
 const digest=createHash('sha256').update(patch).digest('hex');
 assert.equal(digest,ORDER_PATCH_SHA,'unexpected WVL patch content');
 assert.equal(sha.trim().split(/\s+/)[0],digest,'recorded WVL patch SHA differs');
 if(previous)assert.equal(auditOrderPatch(previous).patchSha256,digest);
 return{status:'verified-minimal-wvl-order-patch',base:base.trim(),patchSha256:digest,scope:'exact ordering fix and regression test; no additional batching changes'};
}
async function load(d){return{patch:await readFile(join(d,'wvl-order.patch')),base:await readFile(join(d,'wvl-order-base.txt'),'utf8'),sha:await readFile(join(d,'wvl-order.sha256'),'utf8')};}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)console.log(JSON.stringify(auditOrderPatch(await load(process.argv[2]),process.argv[3]?await load(process.argv[3]):undefined),null,2));
