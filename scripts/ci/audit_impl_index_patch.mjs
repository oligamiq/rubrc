import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
export function validatePatchIdentity({patch,sha,base},previous){
 assert.equal(base.trim(),'07e8d30e340e504655ebace245a8df17f7f91fbf');
 assert.ok(patch.length>0,'empty candidate patch');
 const actual=createHash('sha256').update(patch).digest('hex');
 assert.match(sha.trim(),/^[a-f0-9]{64}\s+\S+$/);
 assert.equal(sha.trim().split(/\s+/)[0],actual,'patch content differs from recorded SHA');
 assert.doesNotMatch(patch,/\+.*(?:CacheProbe|cache_probe|scalar_samples|impl-index-restore-comparison)/,'diagnostic code in candidate');
 if(previous)assert.equal(actual,validatePatchIdentity(previous).patchSha256,'candidate patch changed between phases');
 return{status:'verified-impl-index-patch-identity',base:base.trim(),patchSha256:actual};
}
async function load(dir){return{patch:await readFile(join(dir,'impl-index-candidate.patch'),'utf8'),sha:await readFile(join(dir,'impl-index-candidate.sha256'),'utf8'),base:await readFile(join(dir,'impl-index-analyzer-base.txt'),'utf8')};}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)console.log(JSON.stringify(validatePatchIdentity(await load(process.argv[2]),process.argv[3]?await load(process.argv[3]):undefined),null,2));
