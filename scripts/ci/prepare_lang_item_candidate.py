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
    replace(lang, '#[salsa_macros::tracked(returns(as_deref))]\npub fn crate_lang_items',
            '#[salsa_macros::tracked(returns(as_deref), persist)]\npub fn crate_lang_items')
    replace(lang, '#[salsa_macros::tracked(returns(ref))]\npub fn lang_items',
            '#[salsa_macros::tracked(returns(ref), persist)]\npub fn lang_items')
    replace(lang, '#[derive(Debug, Default, Clone, PartialEq, Eq, Hash)]\n        pub struct $LangItems',
            '#[derive(Debug, Default, Clone, PartialEq, Eq, Hash, serde::Serialize, serde::Deserialize)]\n        pub struct $LangItems')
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
