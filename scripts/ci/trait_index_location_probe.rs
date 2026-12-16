// Resolve each mismatching impl ID against its OWN database. Raw Salsa IDs
// allocated after baseline serialization are not assumed equal across DBs.
impl TraitImpls {
    pub fn cache_probe_location_difference(
        &self,
        left_db: &dyn HirDatabase,
        other: &Self,
        right_db: &dyn HirDatabase,
    ) -> String {
        let mut changed_buckets = 0;
        let mut equal_locations = 0;
        let mut examples = Vec::new();
        for (trait_id, left) in &self.map {
            let Some(right) = other.map.get(trait_id) else {
                continue;
            };
            for (key, (li, _)) in &left.non_blanket_impls {
                let Some((ri, _)) = right.non_blanket_impls.get(key) else {
                    continue;
                };
                if li == ri {
                    continue;
                }
                changed_buckets += 1;
                let left_locs = li.iter().map(|id| id.loc(left_db)).collect::<Vec<_>>();
                let right_locs = ri.iter().map(|id| id.loc(right_db)).collect::<Vec<_>>();
                if left_locs == right_locs {
                    equal_locations += 1;
                }
                if examples.len() < 3 {
                    let mismatches=li.iter().zip(ri.iter()).enumerate().filter(|(_, (l,r))|l!=r).take(2).map(|(i,(l,r))|format!("slot={i} left_id={l:?} right_id={r:?} left_loc={:?} right_loc={:?}",l.loc(left_db),r.loc(right_db))).collect::<Vec<_>>();
                    examples.push(format!("trait={trait_id:?} type={key:?} left_len={} right_len={} ordered_locations_equal={} examples={mismatches:?}",li.len(),ri.len(),left_locs==right_locs));
                }
            }
        }
        format!(
            "changed_buckets={changed_buckets} ordered_locations_equal_buckets={equal_locations} examples={examples:?}"
        )
    }
}
