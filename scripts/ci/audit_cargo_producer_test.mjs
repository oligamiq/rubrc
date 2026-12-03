import{test}from'node:test';import assert from'node:assert/strict';import{auditCargoProducer}from'./audit_cargo_producer.mjs';
const run={id:123,head_sha:'a'.repeat(40),head_repository:{full_name:'oligamiq/rubrc'}};
const old={name:'startup-checkpoint-build / finish / build',conclusion:'success'};
const next={name:'impl-index-startup-candidate / finish / build',conclusion:'success'};
test('accept exact successful old and explicit index candidates',()=>{assert.equal(auditCargoProducer(run,[old],123).implIndexCache,false);assert.equal(auditCargoProducer(run,[next],123).implIndexCache,true);});
test('reject wrong run repo ambiguous unknown or failed producer',()=>{for(const jobs of [[],[old,next],[{...next,conclusion:'failure'}],[{...next,name:'other / finish / build'}]])assert.throws(()=>auditCargoProducer(run,jobs,123));assert.throws(()=>auditCargoProducer(run,[next],124));assert.throws(()=>auditCargoProducer({...run,head_repository:{full_name:'other/repo'}},[next],123));});
