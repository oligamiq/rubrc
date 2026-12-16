"""Prepare isolated production-shaped candidate; no diagnostics or test exports.
Not used by default builds. Caller must bind source hashes and revalidate cache.
"""
from pathlib import Path
import sys
root=Path(sys.argv[1])
def replace(path,old,new):
 p=root/path;s=p.read_text();assert s.count(old)==1,(str(p),old[:80]);p.write_text(s.replace(old,new))
p=root/'crates/hir-ty/src/method_resolution.rs';s=p.read_text()
for name in ['InherentImpls','TraitImpls']:
 old=f'impl {name} {{\n    #[salsa::tracked(returns(ref))]\n    pub fn for_crate'
 assert s.count(old)==1
 s=s.replace(old,old.replace('returns(ref)','returns(ref), persist'))
codec=Path('scripts/ci/impl_index_key_codec.rs').read_text()
a=codec.index('    /// Samples for wire-roundtrip tests;')
b=codec.index('    impl From<Key> for SimplifiedType',a)
codec=codec[:a]+codec[b:]
codec=codec.replace('pub mod index_key_codec {','mod index_key_codec {').replace('pub enum','pub(super) enum')
s+='\n'+codec
for name in ['inherent_index_persistence_prototype.rs','trait_index_persistence_prototype.rs']:
 s+='\n'+Path('scripts/ci/'+name).read_text()
s+='\n'+Path('scripts/ci/impl_index_block_init_probe.rs').read_text().replace('cache_probe_initialize_index_blocks','initialize_std_impl_index_blocks')
p.write_text(s)
replace('crates/hir-def/src/nameres.rs','#[salsa_macros::tracked(returns(ref))]\npub fn block_def_map','#[salsa_macros::tracked(returns(ref), persist)]\npub fn block_def_map')
p=root/'crates/hir/src/lib.rs'
s=p.read_text();assert 'pub fn warm_std_impl_indexes' not in s
s+='''
/// Initialize creator queries for block modules reachable from cached impls.
pub fn initialize_std_impl_index_blocks(db: &dyn db::HirDatabase, krate: base_db::Crate) {
    attach_db(db, || hir_ty::method_resolution::initialize_std_impl_index_blocks(db, krate));
}

/// Prepare both crate-wide impl indexes for a coherent stdlib snapshot.
pub fn warm_std_impl_indexes(db: &dyn db::HirDatabase, krate: base_db::Crate) {
    attach_db(db, || {
        InherentImpls::for_crate(db, krate);
        TraitImpls::for_crate(db, krate);
    });
}

/// Validate restored impl indexes using the IDs preserved by the same snapshot.
pub fn std_impl_indexes_equal(left: &dyn db::HirDatabase, right: &dyn db::HirDatabase, krate: base_db::Crate) -> bool {
    attach_db(left, || {
        let inherent = InherentImpls::for_crate(left, krate);
        let traits = TraitImpls::for_crate(left, krate);
        attach_db_allow_change(right, || {
            inherent == InherentImpls::for_crate(right, krate)
                && traits == TraitImpls::for_crate(right, krate)
        })
    })
}
'''
p.write_text(s)
replace('crates/ide-db/src/semantic_cache.rs','    fn initialize_cache_queries(&self) {\n','''    fn initialize_cache_queries(&self) {
        // Salsa view casters must be initialized before revision validation
        // follows a restored impl-index dependency into name resolution.
        for &krate in base_db::all_crates(self).iter() {
            hir::crate_def_map(self, krate);
            hir::initialize_std_impl_index_blocks(self, krate);
        }
''')
replace('crates/rust-analyzer/src/semantic_cache.rs','''        hir::crate_def_map(&db, krate);
    }
    let mut files = Vec::new();''','''        hir::crate_def_map(&db, krate);
        hir::warm_std_impl_indexes(&db, krate);
    }
    let mut files = Vec::new();''')
replace('crates/rust-analyzer/src/semantic_cache.rs','''            "restored sysroot name resolution differs"
        );''','''            "restored sysroot name resolution differs"
        );
        ensure!(hir::std_impl_indexes_equal(&db, &restored, krate), "restored sysroot impl index differs");''')
