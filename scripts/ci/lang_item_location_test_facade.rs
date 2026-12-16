// Diagnostic-only facade: exercise the interned location, not just numeric ID equality.
pub use hir_def::lang_item::lang_items as cache_probe_lang_items;
pub fn cache_probe_lang_target_location(db: &dyn db::HirDatabase, krate: base_db::Crate) {
    attach_db(db, || {
        let target = hir_def::lang_item::lang_items(db, krate).DerefTarget
            .expect("fixture must expose associated-type lang item");
        let _location = target.lookup(db);
        let items = hir_def::lang_item::lang_items(db, krate);
        let _method = items.Deref_deref.expect("manual method lookup").lookup(db);
        let _variant = items.OptionSome.expect("enum variant lookup").lookup(db);
    });
}
