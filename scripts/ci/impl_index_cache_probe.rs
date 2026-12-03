// Diagnostic appended to ide-db semantic_cache_tests; no production changes.
#[test]
fn restored_impl_index_cache_boundary_probe() {
    use hir::{CacheProbeInherentImpls as InherentImpls, CacheProbeTraitImpls as TraitImpls};
    let fixture = r#"
//- /core/lib.rs crate:core library new_source_root:library
#![no_core]
pub struct Sentinel;
pub trait Marker {}
impl Marker for Sentinel {}
impl Sentinel { pub fn probe(&self) {} }
"#;
    let mut warm = RootDatabase::with_files(fixture);
    let core = all_crates(&warm)[0];
    hir::crate_def_map(&warm, core);
    // Warm both indexes BEFORE serialization: any recomputation after restore
    // is a persistence boundary, not merely missing generation warmup.
    hir::attach_db(&warm, || {
        InherentImpls::for_crate(&warm, core);
        TraitImpls::for_crate(&warm, core);
    });
    let bytes = warm.serialize_cache().unwrap();
    let events = Arc::new(Mutex::new(Vec::new()));
    let recorded = Arc::clone(&events);
    let restored = RootDatabase::deserialize_cache_with_events(
        &bytes,
        Some(Box::new(move |event| recorded.lock().unwrap().push(event))),
    )
    .unwrap();
    hir::attach_db(&restored, || {
        let restored_core = all_crates(&restored)[0];
        let names = || -> Vec<String> {
            events
                .lock()
                .unwrap()
                .iter()
                .filter_map(|event| match event.kind {
                    salsa::EventKind::WillExecute { database_key } => Some(
                        (&restored as &dyn salsa::Database)
                            .ingredient_debug_name(database_key.ingredient_index())
                            .into_owned(),
                    ),
                    _ => None,
                })
                .collect()
        };
        // Preserve results to compare after both queries; no held event mutex while querying.
        let restored_inherent = InherentImpls::for_crate(&restored, restored_core);
        let inherent_events = names();
        assert!(
            !inherent_events.is_empty(),
            "inherent index unexpectedly persisted"
        );
        events.lock().unwrap().clear();
        let restored_traits = TraitImpls::for_crate(&restored, restored_core);
        let trait_events = names();
        assert!(
            !trait_events.is_empty(),
            "trait index unexpectedly persisted"
        );
        assert!(
            hir::attach_db_allow_change(&warm, || InherentImpls::for_crate(&warm, core)
                == restored_inherent),
            "inherent index changed"
        );
        assert!(
            hir::attach_db_allow_change(&warm, || TraitImpls::for_crate(&warm, core)
                == restored_traits),
            "trait index changed"
        );
        println!("[impl-index-cache-probe] restored_inherent={inherent_events:?}");
        println!("[impl-index-cache-probe] restored_traits={trait_events:?}");
        events.lock().unwrap().clear();
        InherentImpls::for_crate(&restored, restored_core);
        TraitImpls::for_crate(&restored, restored_core);
        let second = names();
        assert!(
            second.is_empty(),
            "same-revision second lookup should reuse memos: {second:?}"
        );
        println!(
            "[impl-index-cache-probe] indexes_equal=true second_executions=0 snapshot_bytes={}",
            bytes.len()
        );
    });
}
