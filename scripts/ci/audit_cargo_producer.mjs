import assert from 'node:assert/strict';
export function auditCargoProducer(run,jobs,expectedRun){
 assert.equal(String(run.id),String(expectedRun),'wrong producer run');
 assert.match(run.head_sha,/^[a-f0-9]{40}$/);
 assert.equal(run.head_repository.full_name,'oligamiq/rubrc');
 const names=['startup-checkpoint-build / finish / build','impl-index-startup-candidate / finish / build'];
 const finish=jobs.filter(j=>names.includes(j.name));
 assert.equal(finish.length,1,'exactly one recognized final producer required');
 assert.equal(finish[0].conclusion,'success','producer final build failed');
 return{status:'verified-cargo-producer',sourceSha:run.head_sha,implIndexCache:finish[0].name===names[1],runId:String(run.id)};
}
