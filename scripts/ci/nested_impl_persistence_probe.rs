// Exercise persisted module identities created by unnamed-const block def maps.
#[test]
fn persisted_nested_impl_indexes_survive_revision_and_edit() {
    use hir::{CacheProbeInherentImpls as InherentImpls, CacheProbeTraitImpls as TraitImpls};
    use salsa::Database as _;
    let source = "#![no_core]\npub struct Sentinel;\npub trait Marker {}\nconst _: () = { impl Marker for Sentinel {} impl Sentinel { pub fn nested(&self) {} } };\n";
    let fixture = format!("//- /core/lib.rs crate:core library new_source_root:library\n{source}");
    let mut warm = RootDatabase::with_files(&fixture);
    let core = all_crates(&warm)[0];
    hir::attach_db(&warm, || {
        InherentImpls::for_crate(&warm, core);
        TraitImpls::for_crate(&warm, core);
    });
    let bytes = warm.serialize_cache().unwrap();
    let events = Arc::new(Mutex::new(Vec::new()));
    let record = events.clone();
    let mut restored = RootDatabase::deserialize_cache_with_events(
        &bytes,
        Some(Box::new(move |e| record.lock().unwrap().push(e))),
    )
    .unwrap();
    restored.synthetic_write(salsa::Durability::MEDIUM);
    let restored_core = all_crates(&restored)[0];
    let equal = |db: &RootDatabase| {
        hir::attach_db(db, || {
            let inherent = InherentImpls::for_crate(db, restored_core);
            let traits = TraitImpls::for_crate(db, restored_core);
            hir::attach_db_allow_change(&warm, || {
                (
                    inherent == InherentImpls::for_crate(&warm, core),
                    traits == TraitImpls::for_crate(&warm, core),
                )
            })
        })
    };
    assert_eq!(
        equal(&restored),
        (true, true),
        "nested impl snapshot changed on revision validation"
    );
    let index_executions = events
        .lock()
        .unwrap()
        .iter()
        .filter(|event| match event.kind {
            salsa::EventKind::WillExecute { database_key } => {
                let name = (&restored as &dyn salsa::Database)
                    .ingredient_debug_name(database_key.ingredient_index());
                name.contains("InherentImpls::for_crate") || name.contains("TraitImpls::for_crate")
            }
            _ => false,
        })
        .count();
    assert_eq!(index_executions, 0, "persisted nested indexes recomputed");
    let file = restored_core.data(&restored).root_file_id;
    restored.set_file_text(
        file,
        "#![no_core]\npub struct Sentinel;\npub trait Marker {}\nconst _: () = {};\n",
    );
    assert_eq!(
        equal(&restored),
        (false, false),
        "removed nested impls remained in index (or fixture never indexed them)"
    );
    restored.set_file_text(file, source);
    assert_eq!(
        equal(&restored),
        (true, true),
        "restored nested impls differ after revert"
    );
    println!(
        "[nested-impl-persistence] revision_equal=true index_executions=0 removed_both=true reverted_both=true"
    );
}
