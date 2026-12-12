"""Isolated lang-item persistence prototype, applied after production impl-index patch.
Not integrated into default builds. Require fresh same-binary cache and correctness gates.
"""
from pathlib import Path
import argparse


def patch(root):
    paths = ['crates/hir-def/src/lang_item.rs', 'crates/hir/src/lib.rs',
             'crates/rust-analyzer/src/semantic_cache.rs']
    texts = {p: (root / p).read_text() for p in paths}
    def replace(path, old, new):
        if texts[path].count(old) != 1:
            raise ValueError(f'nonunique patch anchor {path}: {old[:80]}')
        texts[path] = texts[path].replace(old, new)
    lang = paths[0]
    # Keep both result queries revision-local. Only persist the expensive scan's
    # selected definition-map parents. No nested target IDs cross the boundary.
    start = texts[lang].index('    for (_, module_data) in crate_def_map.modules() {')
    end = texts[lang].index('    if matches!(krate.data(db).origin', start)
    replace(lang, texts[lang][start:end], '''    for &owner in lang_item_owners(db, krate) {
        owner.visit(db, |attr, target| {
            if let Some(name) = AttrFlags::lang_item(db, attr) {
                lang_items.assign_lang_item(name, target);
            }
        });
    }

''')
    start = texts[lang].index('impl LangItems {\n    fn collect_lang_item<T>')
    end = texts[lang].index('fn resolve_core_trait(', start)
    replace(lang, texts[lang][start:end], Path(__file__).with_name('lang_item_owner_index.rs').read_text() + '\n')
    facade = paths[1]
    if 'pub fn warm_std_lang_items' in texts[facade]:
        raise ValueError('lang-item facade already patched')
    texts[facade] += '''
/// Prepare only per-crate and transitive language item results for std snapshots.
pub fn warm_std_lang_items(db: &dyn db::HirDatabase, krate: base_db::Crate) {
    attach_db(db, || {
        hir_def::lang_item::crate_lang_items(db, krate);
        hir_def::lang_item::lang_items(db, krate);
    });
}

/// Compare all language item targets across a same-build snapshot roundtrip.
pub fn std_lang_items_equal(left: &dyn db::HirDatabase, right: &dyn db::HirDatabase, krate: base_db::Crate) -> bool {
    attach_db(left, || {
        let local = hir_def::lang_item::crate_lang_items(left, krate);
        let transitive = hir_def::lang_item::lang_items(left, krate);
        attach_db_allow_change(right, || {
            local == hir_def::lang_item::crate_lang_items(right, krate)
                && transitive == hir_def::lang_item::lang_items(right, krate)
        })
    })
}
'''
    cache = paths[2]
    replace(cache, '        hir::warm_std_impl_indexes(&db, krate);',
            '        hir::warm_std_impl_indexes(&db, krate);\n        hir::warm_std_lang_items(&db, krate);')
    anchor = '        ensure!(hir::std_impl_indexes_equal(&db, &restored, krate), "restored sysroot impl index differs");'
    replace(cache, anchor, anchor + '\n        ensure!(hir::std_lang_items_equal(&db, &restored, krate), "restored sysroot lang items differ");')
    for path, text in texts.items():
        (root / path).write_text(text)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('root', type=Path)
    patch(parser.parse_args().root)
