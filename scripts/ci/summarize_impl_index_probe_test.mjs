import{test}from'node:test';import assert from'node:assert/strict';import{summarizeImplIndexProbe}from'./summarize_impl_index_probe.mjs';
const log=`[impl-index-cache-probe] restored_inherent=["InherentImpls::for_crate", "signature", "signature"]
[impl-index-cache-probe] restored_traits=["TraitImpls::for_crate"]
[impl-index-cache-probe] indexes_equal=true second_executions=0 snapshot_bytes=123
 test semantic_cache_tests::restored_impl_index_cache_boundary_probe ... ok
 test result: ok. 5 passed; 0 failed; 0 ignored;
`;
test('summarize separate index events without timing claims',()=>{const r=summarizeImplIndexProbe(log);assert.equal(r.inherent.executions,3);assert.equal(r.inherent.queries.signature,2);assert.equal(r.traits.executions,1);assert.equal(r.releaseAcceptance,false);});
test('reject missing, empty, duplicated, failed or unexecuted evidence',()=>{for(const t of [log.replace('0 failed','1 failed'),log.replace(' ... ok',' ... ignored'),log.replace('["TraitImpls::for_crate"]','[]'),log+log,log+'test result: FAILED. 4 passed; 1 failed;',log+'error[E0433]: missing crate',log.replace('second_executions=0','second_executions=1')])assert.throws(()=>summarizeImplIndexProbe(t));});
