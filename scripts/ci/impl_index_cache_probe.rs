// Diagnostic appended to ide-db semantic_cache_tests; no production changes.
#[test]
fn restored_impl_index_cache_boundary_probe() {
    use hir_ty::method_resolution::{InherentImpls, TraitImpls};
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
    InherentImpls::for_crate(&warm, core);
    TraitImpls::for_crate(&warm, core);
    let bytes = warm.serialize_cache().unwrap();
    let events = Arc::new(Mutex::new(Vec::new()));
    let recorded = Arc::clone(&events);
    let restored = RootDatabase::deserialize_cache_with_events(
        &bytes, Some(Box::new(move |event| recorded.lock().unwrap().push(event))),
    ).unwrap();
    let restored_core = all_crates(&restored)[0];
    let names = || -> Vec<String> {
        events.lock().unwrap().iter().filter_map(|event| match event.kind {
            salsa::EventKind::WillExecute { database_key } => Some(
                (&restored as &dyn salsa::Database)
                    .ingredient_debug_name(database_key.ingredient_index()).to_owned()),
            _ => None,
        }).collect()
    };
    // Preserve results to compare after both queries; no held event mutex while querying.
    let restored_inherent = InherentImpls::for_crate(&restored, restored_core);
    let restored_traits = TraitImpls::for_crate(&restored, restored_core);
    assert_eq!(InherentImpls::for_crate(&warm, core), restored_inherent);
    assert_eq!(TraitImpls::for_crate(&warm, core), restored_traits);
    let first = names();
    assert!(!first.is_empty(), "expected current nonpersistent index queries to execute");
    println!("[impl-index-cache-probe] restored_first={first:?}");
    events.lock().unwrap().clear();
    InherentImpls::for_crate(&restored, restored_core);
    TraitImpls::for_crate(&restored, restored_core);
    let second = names();
    assert!(second.is_empty(), "same-revision second lookup should reuse memos: {second:?}");
    println!("[impl-index-cache-probe] indexes_equal=true second_executions=0 snapshot_bytes={}", bytes.len());
}
