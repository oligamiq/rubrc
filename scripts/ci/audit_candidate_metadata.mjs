import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {STRONG_PROFILE} from './optimization_settings.mjs';
import {validateBatchingEvidence} from './wvl_experiment.mjs';
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
export function auditCandidateMetadata(metadata,optimizationBytes,batchingBytes,expectedSource){
 assert.match(expectedSource,/^[a-f0-9]{40}$/);
 assert.equal(metadata.sourceSha,expectedSource,'candidate differs from requested producer source');
 for(const key of ['analyzerSha','wvlRevision'])assert.match(metadata[key],/^[a-f0-9]{40}$/);
 assert.equal(metadata.coreOptimizationRequested,'O3');assert.equal(metadata.coreOptimization,'O3');
 assert.equal(metadata.vfsInitialHeapBytes,536870912);
 assert.equal(metadata.memoryLockMode,'waiter-aware');assert.equal(metadata.memoryLockBatching,'on');
 assert.deepEqual(metadata.optimizationProfile,STRONG_PROFILE);
 assert.equal(sha(optimizationBytes),metadata.optimizationEvidenceSha256);
 assert.equal(sha(batchingBytes),metadata.memoryLockBatchingEvidenceSha256);
 const optimization=JSON.parse(optimizationBytes),batching=JSON.parse(batchingBytes);
 assert.deepEqual(optimization.profile,STRONG_PROFILE);
 assert.ok(optimization.acceptedWvlOutputs>=7&&optimization.optimizerCommands>=9&&optimization.rustCommands>=3);
 validateBatchingEvidence(batching,'on');
 return {status:'verified-packaged-metadata',sourceSha:expectedSource,wvlRevision:metadata.wvlRevision,analyzerSha:metadata.analyzerSha,optimizationEvidenceSha256:sha(optimizationBytes),batchingEvidenceSha256:sha(batchingBytes),scope:'packaged metadata bound to producer source and bundled evidence; NOT raw compiler proof, coherent cache validation, startup, Cargo or release acceptance',releaseAcceptance:false};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [root,source,output]=process.argv.slice(2);
 const r=auditCandidateMetadata(JSON.parse(await readFile(join(root,'__rubrc_measurement_build.json'),'utf8')),await readFile(join(root,'__rubrc_optimization_evidence.json')),await readFile(join(root,'__rubrc_memory_lock_batching_evidence.json')),source);
 await writeFile(output,JSON.stringify(r,null,2)+'\n');console.log(r);
}
