# Default and candidate native regressions plus real pool dispatch

2026-11-30JST, source0a7b59d2 plus newtest-only changes. No runtimecandidate changes while pinned sourceCI46296735187 runs.

Commands/results:
- cargo test -p vfs --lib →124passed (vfs-default-native-tests.log)
- cargo test -p vfs --lib --features rustc-worker-entry-reset,workspace-write-mtime →124passed (vfs-candidate-native-tests.log)
- timeout60s cargo test --locked --manifest-path verification/cargo-stall-regressions/Cargo.toml →6passed (scoped-real-pool-tests.log)

New test invokes actual pinned VirtualThreadPool through application CleanGuestPool, not merely accessor methods: initialize2workers, dispatch4closures sequentially with bounded5sresponse, assert entryflag0 and preserved currentexit999, resizezero andcheckworker_count0. NativeWVLthreading not browsersharedWasm, cannot prove originalbrowsersemantics byitself. Directwrapper fixture andexactbinarybrowserinterventions complement this. Default/fullfeature hosttests use applicationresolvedregistryWVL; isolatedharness usespinnedcheckout. ExistingtargetWASIcheckalsoPASS.

No performanceclaim from test elapsedtimes. UI30sgate/deployedbaseline unknown andeditedbrowsercandidate pending. FullsourceCI haspassed nativecheckstep andnow buildingWasm/cache; no duplicatebuilddispatch.
