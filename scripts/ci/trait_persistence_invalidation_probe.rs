// Isolated trait index revision and edit regression.
#[test]
fn persisted_trait_index_invalidates_after_source_change() {
    use hir::CacheProbeTraitImpls as TraitImpls;
    use salsa::Database as _;
    let source =
        "#![no_core]\npub struct Sentinel;\npub trait Marker {}\nimpl Marker for Sentinel {}\n";
    let fixture = format!("//- /core/lib.rs crate:core library new_source_root:library\n{source}");
    let mut warm = RootDatabase::with_files(&fixture);
    let core = all_crates(&warm)[0];
    hir::attach_db(&warm, || {
        TraitImpls::for_crate(&warm, core);
    });
    let bytes = warm.serialize_cache().unwrap();
    let events = Arc::new(Mutex::new(Vec::new()));
    let recorded = events.clone();
    let mut restored = RootDatabase::deserialize_cache_with_events(
        &bytes,
        Some(Box::new(move |event| recorded.lock().unwrap().push(event))),
    )
    .unwrap();
    // Force dependency validation before touching either index in the restored DB.
    restored.synthetic_write(salsa::Durability::MEDIUM);
    let restored_core = all_crates(&restored)[0];
    hir::attach_db(&restored, || {
        let actual = TraitImpls::for_crate(&restored, restored_core);
        assert!(hir::attach_db_allow_change(&warm, || actual == TraitImpls::for_crate(&warm, core)));
    });
    println!("[trait-persistence-invalidation] revision_validation=true");
    events.lock().unwrap().clear();
    let file = restored_core.data(&restored).root_file_id;
    restored.set_file_text(
        file,
        &format!("{source}pub struct Added;\nimpl Marker for Added {{}}\n"),
    );
    hir::attach_db(&restored, || {
        let changed = TraitImpls::for_crate(&restored, restored_core);
        assert!(
            hir::attach_db_allow_change(&warm, || changed != TraitImpls::for_crate(&warm, core)),
            "stale index survived source edit"
        );
    });
    let executions = events
        .lock()
        .unwrap()
        .iter()
        .filter(|event| match event.kind {
            salsa::EventKind::WillExecute { database_key } => (&restored as &dyn salsa::Database)
                .ingredient_debug_name(database_key.ingredient_index())
                .contains("TraitImpls::for_crate"),
            _ => false,
        })
        .count();
    assert_eq!(
        executions, 1,
        "changed source must rebuild trait index exactly once"
    );
    // Remove the added impl again, proving no stale extra index entry survives.
    restored.set_file_text(file, source);
    hir::attach_db(&restored, || {
        let reverted = TraitImpls::for_crate(&restored, restored_core);
        assert!(
            hir::attach_db_allow_change(&warm, || reverted == TraitImpls::for_crate(&warm, core))
        );
    });
    println!(
        "[trait-persistence-invalidation] changed_index=true recomputations=1 reverted_index_equal=true"
    );
}
