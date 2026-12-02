# Semantic readiness: sampled wait frames versus relocation lock overhead

2026-12-03 JST. Command `node scripts/ci/profile_semantic_startup.mjs target/release-gates-20261203/source-candidate-46938130534 docs/results/release-gates-20261203/semantic-cpu-profile` completed exit0. Source-built dev candidate core SHA2563a4bd9a56ba08925b72483022a1dfcab1a4d144939587aa21b6765ced1b46ec0. Chrome same local machine as Cargo comparison. No analyzer config/readiness changes. Attach CDP Profiler only after semantic-warming;10ms sampling;23existingtargets,perprofile16MiBcap. 25.744s instrumented phase interval. No attach/stop errors. Newly created targets after phase attachment are not covered. This is NOT acceptance timing or total CPU usage measurement.

## Exact core mapping

Decoded distributed Brotli parts and checked core hash. Used existing extract_wasm_functions.py to produce non-executable diagnostic slice for functions271,1694,1699,1732,1921,280433,280437; wasm-tools print succeeded. Fullslice metadata records original offsets, hot-functions-excerpts.wat is compact excerpt.

- 280437 is directly `memory.atomic.wait32`;280433 is same instruction with timeout capped100000000ns. Most workers spend nearlyall their sampledinterval here, so cannot add these intervals and claim CPU work or contention improvement.
- 1921 also contains atomicwait32 in a waiting loop. Long samples there alone are not evidence of active spin.
- 1694 repeatedlyloads/CAS sharedwordoffset1136260 and waitswhen signbitset;1699 atomic-rmw-sub sameword,notifyforlastreader/writerwaiter pattern. These are relocation read-lock acquire/release shape, not semantic Rust query functions.
- 271 reads offset1134140 (small helper), exactsemanticname notclaimed.

## Aggregation matters

RawCDP profiles have many call-tree node IDs with the same function. Initial topnode-onlysummary underrepresented shared helpers. summarize_semantic_profile.mjs aggregatesbyfunctionNameperworker. Worker15(2474samples,thread_spawn) attributes8.732s to1694 and6.852s to1699,~15.58scombined,plus1.098sto271. Its280437waitsamples0.506s. This identifies lock helpers as a candidate remainingcost in the active worker evenwithboundedbatching64. These are sample-weighted timeDeltas,not exactcallcounts or measuredspeedup; optimizer/inliningandprofilerbiasmayaffectattribution.

## Next decisions

ProductionO3 checkpoint build is running and may inline/removehelperoverhead. Compare itssemanticprofileifstill>30s. If not enough, inspect current conservativebatchingboundaries and measure saferlarger/coarserregions with correctnessproof; do NOTremove lock,patchittonoop,changememorydesign,orweakenreadiness. No claim that all15.58s canbesafelyeliminated. CurrentCargoABBAdevcomparisonremainsseparate.

Raw files: semantic-cpu-profile/{result.json,worker-*.cpuprofile,summary.json,hot-functions.json,hot-functions-excerpts.wat}; full diagnostic .wasm/.wat retained locally. Source/profile scripts and compactevidence arecommittable, originalWasmnotmodified.
