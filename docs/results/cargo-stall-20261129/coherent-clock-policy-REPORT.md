# Isolated shared-clock policy candidate

2026-11-30JST; parent703170e2. Added crates/vfs/src/mutable_file_clock.rs but intentionally NOT declared in application lib.rs, no Cargo feature or runtime integration yet. Imported only by isolated verification harness. Existing builtbrowsercandidate unchanged. No pinnedWVL edits.

Policy: AtomicU64 shared implicit clock reserve=max(realtime,previousinode+1,lastshared+1), checkedoverflow beforemutation; Relaxed CAS ordersnumericreservations only, NOTdataaccess. ResolveWASINOW flags intoexplicitvaluesonce; rejectunknown/conflictingflags; preserveexplicit/omittedtimestamps exactly. Explicitrewind bypassesexhaustedimplicitclock. Clockalone DOESNOTprovideoperationlinearization; content/metadata readers/mutatorsneedsharedsynchronization inwrapper.

Tests: cargo test --locked --manifest-path verification/cargo-stall-regressions/Cargo.toml →12PASS (7prior+5policy). Newtests include32concurrentuniqueconsecutivereservations, samehosttickdifferentinodeorder/backwardclock, overflowinvalidflagsnoadvancement, NOWcombination/exactexplicitvalues, pinnedfilesystemmidbuildedit→explicitdepinfo rewind→source remainsstale thennextbuildanchor becomesfresh. Testoperatesactualpinnedmetadata setters, butmanualfixtureappliesclock: NOTproofofintegratedWASIoperations.

cargo check --locked --manifest-path verification/cargo-stall-regressions/Cargo.toml --target wasm32-wasip1-threads →PASS. Logs coherent-clock-policy-tests.log/coherent-clock-policy-wasi-check.log. TimestampmodulecompiledforWASI, notmergedcore. No newlyrunningjobs.

Next: application integration behindseparatedefaultOFFfeature afterlock/atomicitydesign. Need sharedserialization for mutation+metadata visibility includingEVENT7 vs guestwrite/create/truncate/NOW, preserveexplicitCargo rewind, handlezero-length/create-existing/error paths. Avoidglobalmutex acrossstdio andguestmemory callbacks thatcanblock. Considerworkerpause/deadlock tests. Thenfull124default/featuretests,focusedfilesystemfixtures,sourcebuild+browserall3+unchangedafteredit,matchedperformance iffeasible. Existingworkspace-write-mtimeonly candidate knownunnecessaryrecompile remainsnotadoptable; no releaseclaim.
