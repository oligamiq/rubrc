// Runs in generator after the indexed payload has been encoded. Same executable,
// source DB and sysroot. Timing excludes event observers and correctness checks.
    if let Some(baseline_payload) = baseline_payload {
        for (visit, indexed) in [false, true, true, false].into_iter().enumerate() {
            let input = if indexed { &payload } else { &baseline_payload };
            let start = Instant::now();
            let restored = RootDatabase::deserialize_cache(input)?;
            let decode_ms = start.elapsed().as_millis();
            hir::attach_db(&restored, || {
                for &krate in all_crates(&restored).iter() {
                    hir::CacheProbeInherentImpls::for_crate(&restored, krate);
                    hir::CacheProbeTraitImpls::for_crate(&restored, krate);
                }
            });
            let usable_ms = start.elapsed().as_millis();
            for &krate in all_crates(&db).iter() {
                hir::attach_db(&restored, || -> anyhow::Result<()> {
                    let inherent = hir::CacheProbeInherentImpls::for_crate(&restored, krate);
                    let traits = hir::CacheProbeTraitImpls::for_crate(&restored, krate);
                    ensure!(hir::attach_db_allow_change(&db, || inherent == hir::CacheProbeInherentImpls::for_crate(&db, krate)), "comparison inherent index differs");
                    let trait_equal = hir::attach_db_allow_change(&db, || traits == hir::CacheProbeTraitImpls::for_crate(&db, krate));
                    let ancestry = hir::attach_db_allow_change(&db, || traits.cache_probe_ancestry_difference(&restored, hir::CacheProbeTraitImpls::for_crate(&db, krate), &db));
                    eprintln!("[impl-index-ancestry] visit={visit} indexed={indexed} crate={} {ancestry}", crate_name(&db, krate));
                    if !trait_equal {
                        let difference = hir::attach_db_allow_change(&db, || traits.cache_probe_difference(hir::CacheProbeTraitImpls::for_crate(&db, krate)));
                        eprintln!("[impl-index-difference] visit={visit} indexed={indexed} crate={} {difference}", crate_name(&db, krate));
                        let locations = hir::attach_db_allow_change(&db, || traits.cache_probe_location_difference(&restored, hir::CacheProbeTraitImpls::for_crate(&db, krate), &db));
                        eprintln!("[impl-index-locations] visit={visit} indexed={indexed} crate={} {locations}", crate_name(&db, krate));
                    }
                    ensure!(trait_equal, "comparison trait index differs");
                    Ok(())
                })?;
            }
            eprintln!("[impl-index-restore-comparison] visit={visit} indexed={indexed} bytes={} decode_ms={decode_ms} usable_ms={usable_ms} crates={} indexes_equal=true",input.len(),all_crates(&restored).len());
            drop(restored);
        }
    }
