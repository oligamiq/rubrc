import{test}from'node:test';import assert from'node:assert/strict';import{readFile}from'node:fs/promises';import{auditInherentPersistence}from'./audit_inherent_persistence.mjs';
const base=await readFile(new URL('../../docs/results/release-gates-20261203/inherent-persistence-47088428291/persistence-tests.log',import.meta.url),'utf8');
const enhanced=base.replace('5 passed','6 passed')+`test semantic_cache_tests::persisted_inherent_index_invalidates_after_source_change ... ok
[inherent-persistence-invalidation] revision_validation=true
[inherent-persistence-invalidation] changed_index=true recomputations=1 reverted_index_equal=true
`;
test('real feasibility log accepted only without invalidation claim',()=>{assert.equal(auditInherentPersistence(base,{requireInvalidation:false}).invalidationVerified,false);assert.throws(()=>auditInherentPersistence(base));});
test('require all invalidation markers and test completion',()=>{assert.equal(auditInherentPersistence(enhanced).invalidationVerified,true);for(const text of [enhanced.replace('revision_validation=true','revision_validation=false'),enhanced.replace('reverted_index_equal=true','reverted_index_equal=false'),enhanced.replace('restored_inherent=[]','restored_inherent=["recomputed"]'),enhanced+enhanced,enhanced+'error[E0308]: mismatch'])assert.throws(()=>auditInherentPersistence(text));});
