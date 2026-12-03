// Diagnostic only: classify structural mismatches without relaxing equality.
impl TraitImpls {
    pub fn cache_probe_difference(&self, other: &Self) -> String {
        fn same_multiset<T: PartialEq>(a: &[T], b: &[T]) -> bool {
            if a.len() != b.len() {
                return false;
            }
            let mut used = vec![false; b.len()];
            for item in a {
                let Some(i) = b
                    .iter()
                    .enumerate()
                    .position(|(i, x)| !used[i] && x == item)
                else {
                    return false;
                };
                used[i] = true;
            }
            true
        }
        let mut missing_traits = 0;
        let mut extra_traits = 0;
        let mut missing_types = 0;
        let mut extra_types = 0;
        let mut blanket_order = 0;
        let mut blanket_content = 0;
        let mut impl_order = 0;
        let mut impl_content = 0;
        let mut derive_order = 0;
        let mut derive_content = 0;
        for (id, left) in &self.map {
            let Some(right) = other.map.get(id) else {
                missing_traits += 1;
                continue;
            };
            if left.blanket_impls != right.blanket_impls {
                if same_multiset(&left.blanket_impls, &right.blanket_impls) {
                    blanket_order += 1;
                } else {
                    blanket_content += 1;
                }
            }
            for (key, (li, ld)) in &left.non_blanket_impls {
                let Some((ri, rd)) = right.non_blanket_impls.get(key) else {
                    missing_types += 1;
                    continue;
                };
                if li != ri {
                    if same_multiset(li, ri) {
                        impl_order += 1;
                    } else {
                        impl_content += 1;
                    }
                }
                if ld != rd {
                    if same_multiset(ld, rd) {
                        derive_order += 1;
                    } else {
                        derive_content += 1;
                    }
                }
            }
            extra_types += right
                .non_blanket_impls
                .keys()
                .filter(|k| !left.non_blanket_impls.contains_key(k))
                .count();
        }
        extra_traits += other
            .map
            .keys()
            .filter(|k| !self.map.contains_key(k))
            .count();
        format!(
            "left_traits={} right_traits={} missing_traits={missing_traits} extra_traits={extra_traits} missing_types={missing_types} extra_types={extra_types} blanket_order={blanket_order} blanket_content={blanket_content} impl_order={impl_order} impl_content={impl_content} derive_order={derive_order} derive_content={derive_content}",
            self.map.len(),
            other.map.len()
        )
    }
}
