# Source candidate verification status

2026-11-30; sourcefeatures introducedde3aa1ac, privateCIcheckout6c935d0d. Neitherdefaultenabled, no publisheddeployment.

|layer|evidence|status/limits|
|---|---|---|
|Exactretainedcore entry intervention|46275097273,46275981623,46281940491|initial+unchanged3validtrials,editedoldbinary;exitcodesunknown|
|Nativepinnedfilesystem directwrite|workspace-mtime-candidate/scoped-source-regressions.log|oldmtimebugobserved,sourcecandidatepassed|
|NativeCargo freshnessmechanism|cargo-mtime-native/result.json|changedbytes+oldtime reproducesoldbinary;timestampadvanceEDIT;notbrowserguest|
|Sourceadapter edge/concurrency|scoped-source-edge-tests-fixed.log|5pass;overflowunchanged,missinginode,16serializedwrites,reusedflagpreservescurrentexit|
|Application hostcompile|scoped-app-check.log|bothfeaturesPASS|
|Application WASIcompile|scoped-wasi-check.log|cargo check -p vfs --target wasm32-wasip1-threads --features rustc-worker-entry-reset,workspace-write-mtime PASS (localRust1.98.1)|
|Newcore diagnostic safety|rebuilt-core-probe-tests.log|explicitexactCoreState=false preventsretainedoffsetreads;7testsPASS|
|PinnedCI nativeapplication suite|run46296735187|stepreportedSUCCESS;rawartifactnotavailableuntiljobends|
|RebuiltmergedWasm/browser|run46296735187|inprogress,NOTyetverified|

Runtimecorechanges invalidatefixedoffsetABI. Genericstack/globalsallowed,retainedTLS/park/stderrreadsdisabled. Q4diagnostictransport anddevsourcebuildarenotperformancebaseline. Need finalartifactlogs,realall3Cargooutputs,postCargoeditorhealth,thenmatchedOFF/ON/performance iffeasible. Do not equate compilationsuccess or runtimeidle with successfulguestexit. Goalactive.
