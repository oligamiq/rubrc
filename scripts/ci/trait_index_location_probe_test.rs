// Standalone diagnostic tests. Fake database IDs deliberately differ.
use std::collections::HashMap;
trait HirDatabase {
    fn location(&self, id: u32) -> u32;
}
struct Db(HashMap<u32, u32>);
impl HirDatabase for Db {
    fn location(&self, id: u32) -> u32 {
        self.0[&id]
    }
}
#[derive(Debug, PartialEq)]
struct ImplId(u32);
impl ImplId {
    fn loc(&self, db: &dyn HirDatabase) -> u32 {
        db.location(self.0)
    }
}
struct Bucket {
    non_blanket_impls: HashMap<u32, (Box<[ImplId]>, Box<[u32]>)>,
}
struct TraitImpls {
    map: HashMap<u32, Bucket>,
}
include!("trait_index_location_probe.rs");
fn index(id: u32) -> TraitImpls {
    TraitImpls {
        map: [(
            1,
            Bucket {
                non_blanket_impls: [(
                    2,
                    (
                        vec![ImplId(id)].into_boxed_slice(),
                        Box::new([]) as Box<[u32]>,
                    ),
                )]
                .into(),
            },
        )]
        .into(),
    }
}
#[test]
fn differing_ids_resolve_using_their_own_database() {
    let left = Db([(10, 900), (20, 999)].into());
    let right = Db([(10, 888), (20, 900)].into());
    let result = index(10).cache_probe_location_difference(&left, &index(20), &right);
    assert!(
        result.contains("changed_buckets=1 ordered_locations_equal_buckets=1"),
        "{result}"
    );
}
#[test]
fn differing_ids_and_locations_are_not_equal() {
    let left = Db([(10, 900)].into());
    let right = Db([(20, 901)].into());
    let result = index(10).cache_probe_location_difference(&left, &index(20), &right);
    assert!(
        result.contains("changed_buckets=1 ordered_locations_equal_buckets=0"),
        "{result}"
    );
}
#[test]
fn raw_equal_ids_are_not_covered_by_mismatch_only_diagnostic() {
    // Explicit limitation: this helper is NOT a general cross-DB equality check.
    let left = Db([(10, 900)].into());
    let right = Db([(10, 901)].into());
    let result = index(10).cache_probe_location_difference(&left, &index(10), &right);
    assert!(
        result.contains("changed_buckets=0 ordered_locations_equal_buckets=0"),
        "{result}"
    );
}
