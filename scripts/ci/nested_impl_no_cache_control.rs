// No cache serialization/deserialization anywhere in these controls.
#[test]
fn nested_impl_matched_revision_delete_revert_without_cache() {
    use hir::{CacheProbeInherentImpls as InherentImpls, CacheProbeTraitImpls as TraitImpls};
    use salsa::Database as _;
    let source = "#![no_core]\npub struct Sentinel;\npub trait Marker {}\nconst _: () = { impl Marker for Sentinel {} impl Sentinel { pub fn nested(&self) {} } };\n";
    let fixture = format!("//- /core/lib.rs crate:core library new_source_root:library\n{source}");
    let mut db = RootDatabase::with_files(&fixture);
    let core = all_crates(&db)[0];
    let indexes = |db: &RootDatabase| {
        hir::attach_db(db, || {
            InherentImpls::for_crate(db, core);
            TraitImpls::for_crate(db, core).clone()
        })
    };
    let original = indexes(&db);
    db.synthetic_write(salsa::Durability::MEDIUM);
    assert!(
        indexes(&db) == original,
        "no-cache revision changed trait index"
    );
    let file = core.data(&db).root_file_id;
    db.set_file_text(
        file,
        "#![no_core]\npub struct Sentinel;\npub trait Marker {}\nconst _: () = {};\n",
    );
    let removed = indexes(&db);
    assert!(
        removed != original,
        "matched fixture did not index trait impl"
    );
    db.set_file_text(file, source);
    let recreated = indexes(&db);
    assert!(recreated != removed, "matched trait impl did not return");
    println!(
        "[nested-matched-no-cache-control] serialized=false both_indexes_warmed=true medium_revision_equal=true removed=true recreated=true raw_trait_revert_equal={}",
        recreated == original
    );
}

#[test]
fn nested_impl_delete_revert_without_cache_control() {
    use hir::CacheProbeTraitImpls as TraitImpls;
    let source = "#![no_core]\npub struct Sentinel;\npub trait Marker {}\nconst _: () = { impl Marker for Sentinel {} };\n";
    let fixture = format!("//- /core/lib.rs crate:core library new_source_root:library\n{source}");
    let mut db = RootDatabase::with_files(&fixture);
    let core = all_crates(&db)[0];
    // Arc owns the value, but IDs inside may become obsolete after the edit.
    // Only compare raw index values; never resolve the old IDs against edited DB.
    let original = hir::attach_db(&db, || TraitImpls::for_crate(&db, core).clone());
    let file = core.data(&db).root_file_id;
    db.set_file_text(
        file,
        "#![no_core]\npub struct Sentinel;\npub trait Marker {}\nconst _: () = {};\n",
    );
    let removed = hir::attach_db(&db, || TraitImpls::for_crate(&db, core).clone());
    assert!(removed != original, "fixture failed to index nested impl");
    db.set_file_text(file, source);
    let reverted = hir::attach_db(&db, || TraitImpls::for_crate(&db, core).clone());
    assert!(reverted != removed, "nested impl did not return");
    let raw_equal = reverted == original;
    println!(
        "[nested-no-cache-control] serialized=false removed=true recreated=true raw_revert_equal={raw_equal}"
    );
    // This gate records the measured boolean, not a preselected result.
}
