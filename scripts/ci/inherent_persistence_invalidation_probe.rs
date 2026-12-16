// Appended only to isolated ide-db tests after persistence prototype preparation.
#[test]
fn persisted_inherent_index_roundtrips_primitive_key() {
    use hir::CacheProbeInherentImpls as InherentImpls;
    let mut db = RootDatabase::with_files(
        r#"
//- /core/lib.rs crate:core library new_source_root:library
#![no_core]
impl u32 { pub fn probe(&self) {} }
"#,
    );
    let core = all_crates(&db)[0];
    hir::attach_db(&db, || {
        InherentImpls::for_crate(&db, core);
    });
    let bytes = db.serialize_cache().unwrap();
    let restored = RootDatabase::deserialize_cache(&bytes).unwrap();
    let restored_core = all_crates(&restored)[0];
    hir::attach_db(&restored, || {
        let actual = InherentImpls::for_crate(&restored, restored_core);
        assert!(hir::attach_db_allow_change(&db, || actual == InherentImpls::for_crate(&db, core)));
    });
    println!("[inherent-persistence-invalidation] primitive_roundtrip_equal=true");
}

#[test]
fn persisted_inherent_index_invalidates_after_source_change() {
    use hir::CacheProbeInherentImpls as InherentImpls;
    use salsa::Database as _;
    let source = "#![no_core]\npub struct Sentinel;\nimpl Sentinel { pub fn probe(&self) {} }\n";
    let fixture = format!("//- /core/lib.rs crate:core library new_source_root:library\n{source}");
    let mut warm = RootDatabase::with_files(&fixture);
    let core = all_crates(&warm)[0];
    hir::attach_db(&warm, || {
        InherentImpls::for_crate(&warm, core);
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
        let actual = InherentImpls::for_crate(&restored, restored_core);
        assert!(
            hir::attach_db_allow_change(&warm, || actual == InherentImpls::for_crate(&warm, core))
        );
    });
    println!("[inherent-persistence-invalidation] revision_validation=true");
    events.lock().unwrap().clear();
    let file = restored_core.data(&restored).root_file_id;
    restored.set_file_text(
        file,
        &format!("{source}pub struct Added;\nimpl Added {{ pub fn added(&self) {{}} }}\n"),
    );
    hir::attach_db(&restored, || {
        let changed = InherentImpls::for_crate(&restored, restored_core);
        assert!(
            hir::attach_db_allow_change(&warm, || changed != InherentImpls::for_crate(&warm, core)),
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
                .contains("InherentImpls::for_crate"),
            _ => false,
        })
        .count();
    assert_eq!(
        executions, 1,
        "changed source must rebuild inherent index exactly once"
    );
    // Remove the added impl again, proving no stale extra index entry survives.
    restored.set_file_text(file, source);
    hir::attach_db(&restored, || {
        let reverted = InherentImpls::for_crate(&restored, restored_core);
        assert!(hir::attach_db_allow_change(&warm, || reverted
            == InherentImpls::for_crate(&warm, core)));
    });
    println!(
        "[inherent-persistence-invalidation] changed_index=true recomputations=1 reverted_index_equal=true"
    );
}
