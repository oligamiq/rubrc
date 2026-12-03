"""Prepare isolated ADT-only persistence feasibility test; not production patch."""
from pathlib import Path
import sys
root=Path(sys.argv[1])
p=root/'crates/ide-db/src/semantic_cache.rs'
s=p.read_text()
old='    fn initialize_cache_queries(&self) {\n'
assert s.count(old)==1
s=s.replace(old,old+'''        // Isolated prototype: initialize the persisted DefMap view caster before
        // a new revision follows the inherent-index dependency edge into it.
        // Existing warm DefMap memos should be reused, not regenerated.
        for &krate in base_db::all_crates(self).iter() {
            hir::crate_def_map(self, krate);
            hir::attach_db(self, || hir::cache_probe_initialize_index_blocks(self, krate));
        }
''')
p.write_text(s)
p=root/'crates/hir-def/src/nameres.rs'
s=p.read_text()
old='#[salsa_macros::tracked(returns(ref))]\npub fn block_def_map'
assert s.count(old)==1
p.write_text(s.replace(old,'#[salsa_macros::tracked(returns(ref), persist)]\npub fn block_def_map'))
p=root/'crates/hir-ty/src/method_resolution.rs'
s=p.read_text()
old='''impl InherentImpls {
    #[salsa::tracked(returns(ref))]
    pub fn for_crate'''
assert s.count(old)==1
s=s.replace(old,'''impl InherentImpls {
    #[salsa::tracked(returns(ref), persist)]
    pub fn for_crate''')
s+='\n'+Path('scripts/ci/impl_index_key_codec.rs').read_text()
s+='\n'+Path('scripts/ci/inherent_index_persistence_prototype.rs').read_text()
old='''impl TraitImpls {
    #[salsa::tracked(returns(ref))]
    pub fn for_crate'''
assert s.count(old)==1
s=s.replace(old,'''impl TraitImpls {
    #[salsa::tracked(returns(ref), persist)]
    pub fn for_crate''')
s+='\n'+Path('scripts/ci/trait_index_persistence_prototype.rs').read_text()
s+='\n'+Path('scripts/ci/trait_index_difference_probe.rs').read_text()
s+='\n'+Path('scripts/ci/trait_index_location_probe.rs').read_text()
s+='\n'+Path('scripts/ci/trait_index_ancestry_probe.rs').read_text()
s+='\n'+Path('scripts/ci/impl_index_block_init_probe.rs').read_text()
p.write_text(s)
p=root/'crates/ide-db/src/semantic_cache_tests.rs'
s=p.read_text()
old='''            !inherent_events.is_empty(),
            "inherent index unexpectedly persisted"'''
assert s.count(old)==1
s=s.replace(old,'''            inherent_events.is_empty(),
            "persisted inherent index recomputed"''')
old='''            !trait_events.is_empty(),
            "trait index unexpectedly persisted"'''
assert s.count(old)==1
s=s.replace(old,'''            trait_events.is_empty(),
            "persisted trait index recomputed"''')
s=s.replace('[impl-index-cache-probe]', '[dual-index-persistence-prototype]')
s+='\n'+Path('scripts/ci/inherent_persistence_invalidation_probe.rs').read_text()
s+='\n'+Path('scripts/ci/trait_persistence_invalidation_probe.rs').read_text()
s+='\n'+Path('scripts/ci/impl_index_codec_probe.rs').read_text()
s+='\n'+Path('scripts/ci/nested_impl_persistence_probe.rs').read_text()
p.write_text(s)
p=root/'crates/hir/src/lib.rs'
p.write_text(p.read_text()+'\npub use hir_ty::method_resolution::index_key_codec::{Key as CacheProbeIndexKey, scalar_samples as cache_probe_scalar_samples};\npub use hir_ty::method_resolution::cache_probe_initialize_index_blocks;\n')
