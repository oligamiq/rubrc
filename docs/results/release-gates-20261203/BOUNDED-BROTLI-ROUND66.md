# Round 66 — VFS decoder lifetime and byte verification

2026-12-12 UTC / 2026-12-13 JST. Linux x86_64, Node 24.22.2, Chrome 150.0.7871.24 headless, brotli-dec-wasm 2.3.0, Bun 1.4.2, Vite 8.1.3. Base 81b42df5; experiment source `8c1c928987efa9709100630b13c8bf6ff1c94de6`. The [previous failures](<SYSROOT-WIRE-ROUND65.md>) stand. These are **old-core** diagnostics, not the owner-index preview, no deployment and no feature turned on by default.

## Isolate the loader

`D=docs/results/release-gates-20261203/stream-probe-round66`, `T=target/release-gates-20261203`, `R=$T/wire-pair-d9f6bc21/off`. `node scripts/ci/verify_core_transport.mjs "$R"/assets/vfs.core-*.wasm.br.json "$T/index-profile-core.wasm"` [passed](<stream-probe-round66/transport.json>): five pieces, 107785783 compressed bytes, 499427623 decoded bytes, source hash 68d1d28d62ea6008951bf9c78d9da542a7f5dffe8b15c5fa9887ebcfd4623ef0. In [browser capability test](<stream-probe-round66/decoder.json>), constructing `DecompressionStream` with `brotli` or `br` throws, gzip supported; no native Brotli substitution.

The [initial diagnostic](<stream-probe-round66/initial-probe.mjs.txt>) runs a pinned copy of the compiled utility loader in a fresh module worker served from a blob. Absolute asset URLs, terminal write RPC replaced by resolved promise, loader counters, no guest or editor. Run as `node scripts/ci/probe_brotli_worker.mjs "$R" "$D/worker.json"` with the initial diagnostic saved at that script location. [Initial result](<stream-probe-round66/worker.json>): baseline network compile failed on invalid alignment at 431215601 despite expected byte totals and decoder success. No hashes at that boundary in this trial; **not** proof of decoder corruption, nor a reproduction of the original reload error.

`node scripts/ci/probe_brotli_worker.mjs "$R" "$D/worker-hashed.json"` using the [revised diagnostic](<../../../scripts/ci/probe_brotli_worker.mjs>) at 8c1c9289: compare SHA-256 of every output chunk against the corresponding slice of Node's independently decoded and verified core; require network first, then all five cache hits in a new worker, fresh browser context for each pair. Both modes use identical instrumentation. B explicitly frees each result after reading independently copied output plus code and consumed offset, and frees decoder on flush. All eight compile and byte checks [passed](<stream-probe-round66/worker-hashed.json>), no module-cache shortcuts. [Per-visit summary](<stream-probe-round66/heap-summary.json>): observed Brotli Wasm linear memory capacity **182–437.625 MiB** with finalizers vs **21.25–22.625 MiB** with explicit release. This is decoder capacity only, not RSS, core memory or a claimed latency win. Hash work and different scheduling can change behavior. Neither failure is proven fixed.

## Opt-in implementation

[Bounded transform](<../../../lib/src/bounded_brotli.ts>) used only by the core loader with `VITE_RUBRC_BOUNDED_CORE_BROTLI=1`. Uses subviews, retains the existing 1 MiB output limit, verifies progress, decoder completion and full consumption, frees each result and disposes the decoder idempotently on flush, exception and outer loader settlement. Manifest, per-part, compressed total, decoded total, browser compile and cache commit requirements unchanged. Other Brotli assets and target sysroot use legacy transform. `deno check lib/src/bounded_brotli.ts`, [4 real/fixture tests](<stream-probe-round66/decoder-tests.log>) via `node --test scripts/ci/bounded_brotli_test.mjs` and [5 part stream tests](<stream-probe-round66/part-tests.log>) via `deno test -A page/src/worker_process/parallel_part_download_test.ts` pass.

## End-to-end diagnostic procedure

Isolate `git archive 8c1c9289 -- page lib scripts package.json` in `$T/bounded-source-8c1c9289`, symlink installed root/page/lib node_modules where present. Copy old deterministic generated binding and verified old raw core into that checkout as [previously documented](<SYSROOT-WIRE-ROUND65.md>). [First build](<stream-probe-round66/build.log>) failed before any measurements (Vite off returned nonzero, cause not captured); [second build](<stream-probe-round66/build-b.log>) used a new output path, `RAYON_NUM_THREADS=2`, preflight available 9598512 KiB. The checkout and core are unchanged. Full source SHA as SOURCE_SHA. Both arms bounded decoder enabled; only wire differs, no comparison of bounded vs unbounded speed here. [Identity](<stream-probe-round66/identity.json>) and [compiled worker checks](<stream-probe-round66/workers.json>): same adapter, memory, core, std cache and rust-src, worker bodies equal after normalizing the one flag and thread-worker URL.

```bash
# In disposable checkout; T and W absolute
P=$T/bounded-pair-8c1c9289-b
RAYON_NUM_THREADS=2 RUBRC_SYSROOT_WIRE_PAIR=1 RUBRC_PAIR_BOUNDED_BROTLI=1 VITE_RUBRC_MEASUREMENT_TRACE=0 SOURCE_SHA=8c1c928987efa9709100630b13c8bf6ff1c94de6 node scripts/ci/prepare_frontend_pair.mjs "$T/deterministic-candidate-47177831619-attempt2" "$W/page/src/worker_process/vfs_bindings/vfs.core.wasm" "$P"
# From original project; stop on errors including failed auditFreshVisits after each session
export RUBRC_STARTUP_FRESH_EVIDENCE=1 RUBRC_DIAGNOSTIC_MEMORY_GUARD=1
for arm in 1-off 2-on 3-on 4-off; do node scripts/ci/measure_startup_diagnostic.mjs "$P/${arm#*-}" "$D/$arm"; done
node scripts/ci/summarize_sysroot_wire_pair.mjs "$D" "$P"
```

## Results audited in round 67

The original background job handle was unavailable after interruption, so no process exit code is inferred. All four finished result files were present. Re-running the independent summary on them and the original pair succeeded; no browser runs repeated. [Summary with all eight witnesses](<stream-probe-round66/summary.json>), [phase breakdown](<stream-probe-round66/phase-breakdown.json>), [13 checks](<stream-probe-round66/verification-round67.log>). Every capture has both 35094767-byte validated loads and merges, all fresh diagnostic publications, visible standard-library completions, and no startup overlay. **All eight exceed 30 s.**

| session | cold end-to-end ms | reload end-to-end ms |
|---|---:|---:|
| [1 off](<stream-probe-round66/1-off/result.json>) |43203|45433|
| [2 on](<stream-probe-round66/2-on/result.json>) |45311|44281|
| [3 on](<stream-probe-round66/3-on/result.json>) |51706|51247|
| [4 off](<stream-probe-round66/4-off/result.json>) |64325|56261|

Median off→on: cold 53763.879→48508.504 ms, reload 50846.796→47763.904 ms. Sampled install phase cold 6595→4623 ms, reload 6671→6721 ms. Graph attempts vary 2–3; session minimum host available memory 6626→6495→5012→4782 MiB; first to last cold off varies by over 21 s. Do not attribute the median shifts to wire encoding alone. Full post-graph semantic phase spans 14.2–26.1 s on this host. The dependency uses a strict JSON-value **binary codec with packed u8 arrays**, not decimal JSON text. Changing encoding does not inherently reduce wire bytes. No decision to ship either feature.
