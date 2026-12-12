import{test}from'node:test';import assert from'node:assert/strict';import{auditCargoProducer}from'./audit_cargo_producer.mjs';
const run={id:123,run_attempt:2,head_sha:'a'.repeat(40),head_repository:{full_name:'oligamiq/rubrc'}};
const identity={run_id:123,run_attempt:2,head_sha:run.head_sha};
const old={...identity,name:'startup-checkpoint-build / finish / build',conclusion:'success'};
const next={...identity,name:'impl-index-startup-candidate / finish / build',conclusion:'success'};
test('accept exact successful old and explicit index candidates',()=>{assert.equal(auditCargoProducer(run,[old],123).implIndexCache,false);assert.equal(auditCargoProducer(run,[next],123).implIndexCache,true);});
test('owner candidate requires both the existing index and owner gates',()=>{
 const owner={...next,name:'lang-owner-startup-candidate / finish / build'};
 const audit=auditCargoProducer(run,[owner],123);
 assert.equal(audit.implIndexCache,true);assert.equal(audit.langOwnerCache,true);
 for(const base of [old,next]){
  assert.equal(auditCargoProducer(run,[base],123).langOwnerCache,false);
  assert.throws(()=>auditCargoProducer(run,[base,owner],123));
 }
 assert.throws(()=>auditCargoProducer(run,[{...owner,run_attempt:1}],123));
});
test('reject stale successful attempt or cross-run job',()=>{for(const change of [{run_attempt:1},{run_attempt:undefined},{run_id:124},{head_sha:'b'.repeat(40)}])assert.throws(()=>auditCargoProducer(run,[{...next,...change}],123));assert.throws(()=>auditCargoProducer({...run,run_attempt:undefined},[next],123));assert.equal(auditCargoProducer(run,[next],123).runAttempt,2);});
test('reject wrong run repo ambiguous unknown or failed producer',()=>{for(const jobs of [[],[old,next],[{...next,conclusion:'failure'}],[{...next,name:'other / finish / build'}]])assert.throws(()=>auditCargoProducer(run,jobs,123));assert.throws(()=>auditCargoProducer(run,[next],124));assert.throws(()=>auditCargoProducer({...run,head_repository:{full_name:'other/repo'}},[next],123));});
