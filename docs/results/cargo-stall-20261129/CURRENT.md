# Current Cargo stall investigation

Updated2026-11-29; branch perf/memory-lock-batching. Goal active, no productionfix/publicdeploy/defaultenablement. PinnedWVL77f45543 read-only.

- Valid originalcore Cargo initial times out180s; main rustc parks in MPMC, readlock0 at capture. Childstderr117bytes only dep-infoartifact, not panic.
- Previous flagclear experiments46269336168/46269981727 and trace46270954436 INVALID interventions: rawcore changed but production loaded original retainedBrotli. Explicit corrections in eachREPORT. Do not reuse negativeefficacy claims.
- Harness fixed ae1e6306: alteredcore gets regeneratedQ4Brotli transport, streamdecompressionSHA matches selectedcore, parts≤24MiB, metadata saved. Q4timings not benchmarkcomparable.
- First VALID runtime trace46274396186: runtimeglobal19 present; all nonzeroPC317845286→func185084+30→first zero-exit flagfallback1. Not necessarily panic. LastPC retained even when mainflagreset0. Returnedworkers currentTLS26602360/26678616 flag1 with samePC. Supports staleworkerstate hypothesis but temporalcausality not proven.
- Correctly delivered flagclear46275097273 COMPLETED: initialmarker+prompt3.006s,unchanged1.245s; first successfulobservations! Editedrun timeout180s with page BroadcastChannel closedpostMessageerror; shellwaiting,childflags0,stderr0,NOT originalrustcpark. See runREPORT/rawartifacts. Strong stale-workerflag evidence but onevalidtrial only. Next repeat/diagnose edit channel lifecycle, implement sourcelevelscopedfix outside pinnedWVL. No jobsactive. Do NOT complete goal unless cause/fix/regressions established.
- Local guest crates/vfs/rustc_opt.wasm Gitblob55a9b694... matches originalpreview sourceff3e160d tree; guest hasDWARF. wasm-tools addr2line available, no LLVM tools discovered. Exact mergedfunc→guest mapping notyetbuilt.
- No active subagents. Preserve unrelated lsp_opt.wasm/generatedadapter/worker.ts and untrackedplans. All observed trace/disassembly files in thisdirectory; actual-exit-site.wat indexes retained, offsets sliced; slicemetadata target/cargo-stall-exit-site.json maps originalbody317845256,slicebody1013228.
