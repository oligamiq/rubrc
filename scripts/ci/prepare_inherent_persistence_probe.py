"""Prepare isolated ADT-only persistence feasibility test; not production patch."""
from pathlib import Path
import sys
root=Path(sys.argv[1])
p=root/'crates/hir-ty/src/method_resolution.rs'
s=p.read_text()
old='''impl InherentImpls {
    #[salsa::tracked(returns(ref))]
    pub fn for_crate'''
assert s.count(old)==1
s=s.replace(old,'''impl InherentImpls {
    #[salsa::tracked(returns(ref), persist)]
    pub fn for_crate''')
s+='\n'+Path('scripts/ci/inherent_index_persistence_prototype.rs').read_text()
p.write_text(s)
p=root/'crates/ide-db/src/semantic_cache_tests.rs'
s=p.read_text()
old='''            !inherent_events.is_empty(),
            "inherent index unexpectedly persisted"'''
assert s.count(old)==1
s=s.replace(old,'''            inherent_events.is_empty(),
            "persisted inherent index recomputed"''')
s=s.replace('[impl-index-cache-probe]', '[inherent-persistence-prototype]')
s+='\n'+Path('scripts/ci/inherent_persistence_invalidation_probe.rs').read_text()
p.write_text(s)
