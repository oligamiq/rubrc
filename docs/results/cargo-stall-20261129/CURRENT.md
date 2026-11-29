# Current Cargo stall investigation

Updated2026-11-29; branch perf/memory-lock-batching. Goal active, no productionfix/publicdeploy/defaultenablement. PinnedWVL77f45543 read-only.

- Valid originalcore Cargo initial times out180s; main rustc parks in MPMC, readlock0 at capture. Childstderr117bytes only dep-infoartifact, not panic.
- Previous flagclear experiments46269336168/46269981727 and trace46270954436 INVALID interventions: rawcore changed but production loaded original retainedBrotli. Explicit corrections in eachREPORT. Do not reuse negativeefficacy claims.
- Harness fixed ae1e6306: alteredcore gets regeneratedQ4Brotli transport, streamdecompressionSHA matches selectedcore, parts≤24MiB, metadata saved. Q4timings not benchmarkcomparable.
- First VALID runtime trace46274396186: runtimeglobal19 present; all nonzeroPC317845286→func185084+30→first zero-exit flagfallback1. Not necessarily panic. LastPC retained even when mainflagreset0. Returnedworkers currentTLS26602360/26678616 flag1 with samePC. Supports staleworkerstate hypothesis but temporalcausality not proven.
- Correctly delivered flagclear candidate rerun46275097273 active; monitor bash-59c2fc7357be42d3. Only exactcorefunc185192 prepend flag9=0; validatedbinary/tinyfixture. Need retrieve frontend-init-comparison-46275097273 and inspect transportdecodedSHA, actualframes/state/Cargo result. Do NOT complete goal unless cause/fix/regressions established.
- Local guest crates/vfs/rustc_opt.wasm Gitblob55a9b694... matches originalpreview sourceff3e160d tree; guest hasDWARF. wasm-tools addr2line available, no LLVM tools discovered. Exact mergedfunc→guest mapping notyetbuilt.
- No active subagents. Preserve unrelated lsp_opt.wasm/generatedadapter/worker.ts and untrackedplans. All observed trace/disassembly files in thisdirectory; actual-exit-site.wat indexes retained, offsets sliced; slicemetadata target/cargo-stall-exit-site.json maps originalbody317845256,slicebody1013228.
