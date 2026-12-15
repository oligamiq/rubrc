// Initialize restored block-def-map query casters and preserve the creator
// memos for tracked module identities reachable from persisted indexes.
pub fn cache_probe_initialize_index_blocks(db: &dyn HirDatabase, krate: Crate) {
    let mut modules = Vec::new();
    for ids in InherentImpls::for_crate(db, krate).map.values() {
        modules.extend(ids.iter().map(|id| id.loc(db).container));
    }
    for bucket in TraitImpls::for_crate(db, krate).map.values() {
        modules.extend(bucket.blanket_impls.iter().map(|id| id.loc(db).container));
        for (ids, _) in bucket.non_blanket_impls.values() {
            modules.extend(ids.iter().map(|id| id.loc(db).container));
        }
    }
    let mut seen = std::collections::HashSet::new();
    for mut module in modules {
        loop {
            if !seen.insert(module) {
                break;
            }
            if let Some(block) = module.block(db) {
                block_def_map(db, block);
            }
            match module.containing_module(db) {
                Some(parent) => module = parent,
                None => break,
            }
        }
    }
}
