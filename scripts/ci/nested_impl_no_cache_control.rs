// No cache serialization/deserialization anywhere in this control.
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
