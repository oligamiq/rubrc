# Independent timestamp mechanism and edge regressions

2026-11-30JST, application revision1d30039b. Native environment recorded cargo-mtime-environment.log (not browser guestRust1.83). Source-candidate fullCI46296735187 still running; no efficacyclaim from this nativefixture.

Procedure: python3 scripts/ci/cargo_mtime_fixture.py docs/results/cargo-stall-20261129/cargo-mtime-native. Fresh isolated dependencyfreeCargo project, noexistingproject touched/cleaned. CompileBASE withsource mtime0; change toEDIT keepingmtime0 (matching actualWVLwrite_file behavior); Cargo stilloutputsBASE despite changedSHA. Only advance source timestamp torealUNIXns; identicalEDITsourceSHA nowoutputsEDIT; unchangedrerunEDIT. All4nativeCargoexitcodes0. Confirms Cargo freshness mechanism independently ofMonaco/LSP; mergedWasm correctness stillneedsfullbuild.

Additional actualsource/pinnedWVLregressions: concurrent16changedwrites sameclock serialize timestamps1000..1015 andbytesunderinodeguard; missinginodeBADF; overflowmtimeMAX rejected beforecontentmutation; identicalbytes withmtimeMAX remainOK. 5testspass in scoped-source-edge-tests-fixed.log. Firstedgefixture usedu32missinginode butactualInodeIdusize; compileerror retained scoped-source-edge-tests.log then corrected. These tests do not establish crashrecovery/wholeapp concurrency correctness or fullCargo nonregression.

Sourcebuild checkoutproblem corrected; CI now passes checkout/runtime/pinnedresolution and buildingtools. No newdispatch whileactive (samebranch concurrencycancel). DefaultfeaturesremainOFF; pinnedWVLread-only. NativeCargo project targetbuildoutputs not intendedgitdeliverables; keepresult/source/log only.
