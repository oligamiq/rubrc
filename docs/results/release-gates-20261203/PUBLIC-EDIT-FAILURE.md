# Public UI edit run returned stale executable output

2026-12-03 JST. Procedure: measure_public_ui_cargo.mjs https://rubrc.pages.dev/ docs/results/release-gates-20261203/public-common-ui-first. Chrome150.0.7871.24,1280x900,HC4, fresh browser; target selected and additional sysroot completion/prompt observed before timing. Exact clipboard paste/copy roundtrip for each changed source. No privateAPI/model mutation.

Observed initial click→new output+prompt6980.90ms; unchanged1434.12ms. Initial Compiling main/5.77s, unchanged noCompiling/0.85s. Editedsource requests101sum348551markerCARGO_bf294a84f9e3_EDIT_348551, clipboardroundtripmatches. Terminal nevertheless shows noCompiling, Finished0.59s, Running, OLD CARGO_bf294a84f9e3_BASE_338350,prompt. Harnesswaited180sfornewmarker and exited1; this timeout is NOTcompiletime and NOTstall.

Raw result.json includes DOM snapshots, both exactsources,baseline/terminal. Must not silently patchpublishedbaseline or countstaleexecutableasfastsuccess. Prior app investigation found missingwrite-mtime, consistentbutnotprovenhere: editorroundtrip doesnotproveVFSack. Need separate read-only VFSsourceconfirmation throughordinaryshell (cat src/main.rs) or narrowly scoped diagnostic beforecausalclaim. Compare initial/unchanged timings separately; editedoperation currently correctnessfailure,notnumericregression.

## Follow-up read-only VFS observation (round24)

Repeated against the fixed local published snapshot, same common UI operations, explicit `RUBRC_UI_READ_SOURCE_AFTER_FAILURE=1`. After edited run again returned old BASE marker, ordinary terminal `cat /src/main.rs` returned the entire edited source (limit101/assert348551/EDIT marker), followed by a fresh echo barrier and prompt. `audit_public_stale_source.mjs` compared the readback byte-for-byte with the expected edited source: PASS. Raw evidence and independent audit are under public-edit-source-diagnostic/{result.json,source-audit.json}. This rules out merely having an edited editor buffer at the later readback point, but does not establish VFS contents at the earlier compile-click instant or independently prove an mtime root cause. Failure timeout remains non-performance data.

## Historical job note

Publicsnapshotjobbash-f3457e9f305f4d79 downloadsobservedresources unchangedinto target/release-gates-20261203/public; public-snapshot.json recordsURL/header/sha. Externalsysrootstaysnetworkuntilsharedrequestfixtureadded. CIsourcebuild46938130534 ongoing watchbash-f742ad3c23e34569. Nootherjobs.
