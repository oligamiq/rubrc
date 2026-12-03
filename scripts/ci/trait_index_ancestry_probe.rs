// Diagnostic structural ancestry, not a physical-source canonicalizer:
// crate and macro file identities are still snapshot-relative.
fn cache_probe_module_ancestry(db: &dyn HirDatabase, mut module: hir_def::ModuleId) -> String {
    let mut parts = Vec::new();
    for _ in 0..256 {
        let block = module.block(db).map(|b| format!("{:?}", b.loc(db).ast_id));
        parts.push(format!(
            "crate={:?},name={:?},block={block:?}",
            module.krate(db),
            module.name(db)
        ));
        match module.containing_module(db) {
            Some(parent) => module = parent,
            None => return format!("{parts:?}"),
        }
    }
    panic!("module ancestry exceeds diagnostic limit");
}
impl TraitImpls {
    pub fn cache_probe_ancestry_difference(
        &self,
        left_db: &dyn HirDatabase,
        other: &Self,
        right_db: &dyn HirDatabase,
    ) -> String {
        fn signature(db: &dyn HirDatabase, id: ImplId) -> String {
            let loc = id.loc(db);
            format!(
                "ast={:?};module={}",
                loc.id,
                cache_probe_module_ancestry(db, loc.container)
            )
        }
        let mut checked = 0;
        let mut different = 0;
        let mut raw_equal_different = 0;
        let mut examples = Vec::new();
        let mut compare = |left: &[ImplId], right: &[ImplId]| {
            checked += 1;
            let l = left
                .iter()
                .map(|&id| signature(left_db, id))
                .collect::<Vec<_>>();
            let r = right
                .iter()
                .map(|&id| signature(right_db, id))
                .collect::<Vec<_>>();
            if l != r {
                different += 1;
                if left == right {
                    raw_equal_different += 1;
                }
                if examples.len() < 2 {
                    examples.push(format!(
                        "left_len={} right_len={} first_difference={:?}",
                        l.len(),
                        r.len(),
                        l.iter().zip(&r).find(|(a, b)| a != b)
                    ));
                }
            }
        };
        let mut missing_keys = 0;
        for (trait_id, left) in &self.map {
            let Some(right) = other.map.get(trait_id) else {
                missing_keys += 1;
                continue;
            };
            compare(&left.blanket_impls, &right.blanket_impls);
            for (key, (li, _)) in &left.non_blanket_impls {
                let Some((ri, _)) = right.non_blanket_impls.get(key) else {
                    missing_keys += 1;
                    continue;
                };
                compare(li, ri);
            }
            missing_keys += right
                .non_blanket_impls
                .keys()
                .filter(|k| !left.non_blanket_impls.contains_key(k))
                .count();
        }
        missing_keys += other
            .map
            .keys()
            .filter(|k| !self.map.contains_key(k))
            .count();
        format!(
            "checked_lists={checked} different_ancestry_lists={different} raw_equal_different_lists={raw_equal_different} missing_keys={missing_keys} examples={examples:?}"
        )
    }
}
