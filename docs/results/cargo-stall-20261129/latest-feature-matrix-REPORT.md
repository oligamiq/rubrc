# Latest-source feature compatibility matrix

Date: 2026-12-02 JST. Source4c64a5e3 (includestrailing-dotfix55784e92; independentofrunningCIf42fc161). No source changes this step.

Commands/outcomes:
- cargo test -p vfs --lib →124PASS latest-default-tests.log
- cargo test -p vfs --lib --features rustc-worker-entry-reset,workspace-write-mtime →124PASS latest-legacy-feature-tests.log
- cargo test -p vfs --lib --features rustc-worker-entry-reset,workspace-write-mtime,mutable-file-clock →126PASS latest-combined-feature-tests.log
- cargo check -p vfs --target wasm32-wasip1-threads --features rustc-worker-entry-reset,workspace-write-mtime,mutable-file-clock →PASS latest-combined-wasi-check.log

BothclockflagscompilewithcoherentEVENT7branchandoldmoduleunusedwarning(expected). Thesechecksconfirmconfigurationcompatibility+existingtestbehavior, NOTbrowserEVENT7delivery/performance/merged-coreexecution. Latestexplicitcoherent-only126apptestspassedpreviousstep; helper22 tests covercandidatefunctions. Default[] unchanged, oldfeaturepreservedforreproducibility, no public/defaultenablement.

RunningprivateCI46874643155 stillsourcef42fc161 withoutlatestpathfix; don'tlabelresultaslatestsource. Itsnativepassandmergedbuildinprogress,watchbash-b6d9de1aa77142b7. No otherpendinglocaljobs. Needpreviewdownload/readonlyBrotliidentity/4Cargoresults/postCargoeditorresults. No newCIqueued. Userreleaseconditionsremainunproven.
