// Standalone tests for the diagnostic classifier, using plain IDs only.
use std::collections::HashMap;
struct OneTraitImpls {
    non_blanket_impls: HashMap<u32,(Box<[u32]>,Box<[u32]>)>,
    blanket_impls: Box<[u32]>,
}
struct TraitImpls { map: HashMap<u32,OneTraitImpls> }
include!("trait_index_difference_probe.rs");
fn fixture(values: &[u32]) -> TraitImpls {
    TraitImpls { map: [(1,OneTraitImpls {non_blanket_impls:[(2,(values.into(),vec![9].into_boxed_slice()))].into(),blanket_impls:vec![3,4].into_boxed_slice()})].into() }
}
#[test]
fn separates_order_from_content_and_duplicate_counts() {
    let a=fixture(&[1,2,2]);
    let b=fixture(&[2,1,2]);
    let c=fixture(&[1,1,2]);
    let order=a.cache_probe_difference(&b);
    assert!(order.contains("impl_order=1 impl_content=0"),"{order}");
    let content=a.cache_probe_difference(&c);
    assert!(content.contains("impl_order=0 impl_content=1"),"{content}");
}
#[test]
fn detects_missing_traits_and_type_keys() {
    let a=fixture(&[1]);let mut b=fixture(&[1]);
    let value=b.map.get_mut(&1).unwrap().non_blanket_impls.remove(&2).unwrap();
    b.map.get_mut(&1).unwrap().non_blanket_impls.insert(7,value);
    let delta=a.cache_probe_difference(&b);
    assert!(delta.contains("missing_types=1 extra_types=1"),"{delta}");
    let empty=TraitImpls{map:HashMap::new()};
    assert!(a.cache_probe_difference(&empty).contains("missing_traits=1 extra_traits=0"));
    assert!(empty.cache_probe_difference(&a).contains("missing_traits=0 extra_traits=1"));
}
