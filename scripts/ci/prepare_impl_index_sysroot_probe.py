"""Instrument only the isolated native full-sysroot cache generator."""
from pathlib import Path
import sys
p=Path(sys.argv[1])/'crates/rust-analyzer/src/semantic_cache.rs'
s=p.read_text()
old='''    for krate in crates {
        ensure!('''
assert s.count(old)==1
s=s.replace(old,'''    let baseline_payload = if std::env::var_os("RA_IMPL_INDEX_RESTORE_COMPARISON").is_some() {
        for &krate in &crates { hir::crate_def_map(&db, krate); }
        Some(db.serialize_cache()?)
    } else { None };
    for krate in crates {
        ensure!(''')
old='''        hir::crate_def_map(&db, krate);
    }
    let mut files = Vec::new();'''
assert s.count(old)==1
s=s.replace(old,'''        hir::crate_def_map(&db, krate);
        let start = Instant::now();
        hir::attach_db(&db, || {
            hir::CacheProbeInherentImpls::for_crate(&db, krate);
            hir::CacheProbeTraitImpls::for_crate(&db, krate);
        });
        eprintln!("[impl-index-sysroot] warm crate={} ms={}", crate_name(&db, krate), start.elapsed().as_millis());
    }
    let mut files = Vec::new();''')
old='    let payload = db.serialize_cache()?;'
assert s.count(old)==1
s=s.replace(old,'''    let encode_start = Instant::now();
    let payload = db.serialize_cache()?;
    eprintln!("[impl-index-sysroot] encoded bytes={} ms={}", payload.len(), encode_start.elapsed().as_millis());''')
old='    let restored = RootDatabase::deserialize_cache(&payload)?;'
assert s.count(old)==1
s=s.replace(old,'''    let executed = std::sync::Arc::new(std::sync::Mutex::new(Vec::new()));
    let record = executed.clone();
    let decode_start = Instant::now();
    let mut restored = RootDatabase::deserialize_cache_with_events(&payload, Some(Box::new(move |event| {
        if let salsa::EventKind::WillExecute { database_key } = event.kind {
            record.lock().unwrap().push(database_key.ingredient_index());
        }
    })))?;
    eprintln!("[impl-index-sysroot] decoded ms={}", decode_start.elapsed().as_millis());
    salsa::Database::synthetic_write(&mut restored, salsa::Durability::MEDIUM);
    eprintln!("[impl-index-sysroot] medium_revision_before_reuse=true");
    let reuse_start = Instant::now();
    for &krate in all_crates(&db).iter() {
        hir::attach_db(&restored, || -> anyhow::Result<()> {
            let inherent = hir::CacheProbeInherentImpls::for_crate(&restored, krate);
            let traits = hir::CacheProbeTraitImpls::for_crate(&restored, krate);
            ensure!(hir::attach_db_allow_change(&db, || inherent == hir::CacheProbeInherentImpls::for_crate(&db, krate)), "restored inherent index differs");
            ensure!(hir::attach_db_allow_change(&db, || traits == hir::CacheProbeTraitImpls::for_crate(&db, krate)), "restored trait index differs");
            Ok(())
        })?;
    }
    let index_executions = executed.lock().unwrap().iter().filter(|&&index| {
        let name = (&restored as &dyn salsa::Database).ingredient_debug_name(index);
        name.contains("InherentImpls::for_crate") || name.contains("TraitImpls::for_crate")
    }).count();
    ensure!(index_executions == 0, "restored index recomputed {index_executions} times");
    eprintln!("[impl-index-sysroot] verified crates={} indexes_equal=true index_executions=0 reuse_ms={}", all_crates(&db).len(), reuse_start.elapsed().as_millis());''')
old='    let executed = std::sync::Arc::new(std::sync::Mutex::new(Vec::new()));'
assert s.count(old)==1
s=s.replace(old,Path('scripts/ci/impl_index_restore_comparison.rs').read_text()+'\n'+old)
p.write_text(s)
