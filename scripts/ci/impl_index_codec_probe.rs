// Real MessagePack roundtrips for every non-ID key variant and scalar width.
#[test]
fn impl_index_key_wire_roundtrips_all_scalar_variants() {
    use hir::CacheProbeIndexKey as Key;
    let cases = hir::cache_probe_scalar_samples();
    assert_eq!(cases.len(), 34);
    let mut encodings = std::collections::HashSet::new();
    for original in &cases {
        let wire = Key::try_from(original).unwrap();
        let bytes = rmp_serde::to_vec(&wire).unwrap();
        assert!(
            encodings.insert(bytes.clone()),
            "different keys encoded identically"
        );
        let decoded: Key = rmp_serde::from_slice(&bytes).unwrap();
        let restored = decoded.into();
        assert!(
            *original == restored,
            "key changed in MessagePack roundtrip"
        );
    }
    assert!(
        rmp_serde::from_slice::<Key>(&[0xff]).is_err(),
        "invalid wire discriminant accepted"
    );
    println!(
        "[impl-index-codec] scalar_roundtrips=34 unique_encodings=34 invalid_wire_rejected=true"
    );
}
