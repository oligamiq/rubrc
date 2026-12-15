// Appended only to ide-db semantic_cache_tests in isolated correctness builds.
#[test]
fn restored_lang_items_reuse_and_invalidate() {
    use salsa::Database as _;
    let fixture = r#"
//- /core/lib.rs crate:core library new_source_root:library
#![no_core]
#![feature(lang_items)]
#[lang = "sized"]
pub trait Sized {}
#[lang = "deref"]
pub trait Deref {
    #[lang = "deref_target"]
    type Target;
    fn deref(&self) -> &Self::Target;
}
pub enum Choice {
    #[lang = "Some"]
    Present,
    Empty,
}
pub trait Extra { type Hidden; }
//- /alloc/lib.rs crate:alloc deps:core library new_source_root:library
#![no_core]
extern crate core;
"#;
    let mut warm = RootDatabase::with_files(fixture);
    let crates = all_crates(&warm).to_vec();
    for &krate in &crates {
        hir::crate_def_map(&warm, krate);
        hir::warm_std_impl_indexes(&warm, krate);
        hir::warm_std_lang_items(&warm, krate);
    }
    let core = crates[0];
    let alloc = crates[1];
    assert!(hir::cache_probe_lang_items(&warm, alloc).Sized.is_some());
    let bytes = warm.serialize_cache().unwrap();
    let events = Arc::new(Mutex::new(Vec::new()));
    let recorded = events.clone();
    let mut restored = RootDatabase::deserialize_cache_with_events(&bytes, Some(Box::new(move |event| {
        if let salsa::EventKind::WillExecute { database_key } = event.kind {
            recorded.lock().unwrap().push(database_key.ingredient_index());
        }
    }))).unwrap();
    restored.synthetic_write(salsa::Durability::MEDIUM);
    for &krate in &crates {
        assert!(hir::std_lang_items_equal(&warm, &restored, krate));
    }
    hir::cache_probe_lang_target_location(&restored, alloc);
    let lang_executions = |db: &RootDatabase| -> usize {
        events.lock().unwrap().iter().filter(|&&index| {
            let name = (db as &dyn salsa::Database).ingredient_debug_name(index);
            // Result queries must run to create children. Only the owner scan is persisted.
            name == "lang_item_owners"
        }).count()
    };
    assert_eq!(lang_executions(&restored), 0, "restored language-item memo recomputed");
    let user_fixture = format!("{fixture}//- /main.rs crate:main deps:alloc,core new_source_root:local\n#![no_core]\nextern crate alloc;\nfn main() {{}}\n");
    test_fixture::ChangeFixture::parse(&user_fixture).change.apply(&mut restored);
    events.lock().unwrap().clear();
    hir::warm_std_lang_items(&restored, core);
    hir::warm_std_lang_items(&restored, alloc);
    assert_eq!(lang_executions(&restored), 0, "user attachment invalidated std language items");
    let user = *all_crates(&restored).last().unwrap();
    restored.set_file_text(user.data(&restored).root_file_id, "#![no_core]\nextern crate alloc;\nfn main() { let _x = 1; }\n");
    events.lock().unwrap().clear();
    hir::warm_std_lang_items(&restored, alloc);
    assert_eq!(lang_executions(&restored), 0, "user edit invalidated std language items");
    hir::cache_probe_lang_target_location(&restored, alloc);
    // A previously unselected owner becomes relevant without changing its signature.
    let core_text = restored.file_text(core.data(&restored).root_file_id).text(&restored).to_string();
    let added = core_text.replace("type Hidden;", "#[lang = \"future_output\"] type Hidden;");
    assert_ne!(added, core_text);
    assert!(hir::cache_probe_lang_items(&restored, alloc).FutureOutput.is_none());
    restored.set_file_text(core.data(&restored).root_file_id, &added);
    events.lock().unwrap().clear();
    assert!(hir::cache_probe_lang_items(&restored, alloc).FutureOutput.is_some());
    assert!(lang_executions(&restored) > 0, "newly relevant owner missed by index");
    restored.set_file_text(core.data(&restored).root_file_id, "#![no_core]\n#![feature(lang_items)]\npub trait Sized {}\n");
    events.lock().unwrap().clear();
    assert!(hir::cache_probe_lang_items(&restored, alloc).Sized.is_none(), "stale transitive lang item after dependency edit");
    assert!(lang_executions(&restored) > 0, "real std change did not invalidate lang item cache");
    println!("[lang-item-persistence] roundtrip_equal=true medium_reuse=true user_attach_reuse=true user_edit_reuse=true dependency_invalidation=true bytes={}", bytes.len());
}
