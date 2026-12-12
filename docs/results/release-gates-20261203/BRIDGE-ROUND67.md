# Round 67 — distinguish transfer from extraction and host scheduling

2026-12-12 UTC / 13 JST, Linux x86_64, Node v24.22.2, Chrome 150.0.7871.24. Same old-core [bounded pair](<BOUNDED-BROTLI-ROUND66.md>) built from 8c1c928987efa9709100630b13c8bf6ff1c94de6. Goal: determine whether reducing synchronous read time could help. These are separate instrumented diagnostics, not acceptance or Cargo trials. The [gate](<../../../scripts/ci/audit_startup_gate.mjs>) rejects any `[sysroot-bridge]` marker or explicit instrumented flag; [9 checks pass](<bridge-round67/gate-tests.log>). No changes to the producer or production settings.

```bash
D=docs/results/release-gates-20261203
T=target/release-gates-20261203
P=$T/bridge-round67
E=$D/bridge-round67
node scripts/ci/probe_sysroot_bridge.mjs "$T/bounded-pair-8c1c9289-b" "$D/stream-probe-round66" "$P" "$E"
# Aborted at off cold; run enabled independently for diagnostic counts only, never replace off.
RUBRC_STARTUP_FRESH_EVIDENCE=1 RUBRC_DIAGNOSTIC_MEMORY_GUARD=1 node scripts/ci/measure_startup_diagnostic.mjs "$P/on" "$E/on"
node scripts/ci/probe_dispatch_yield.mjs "$P" "$E"
```

[Hashes](<bridge-round67/identity.json>) before/after patching both worker types in disposable copies. Each measured interval starts just before building the RPC argument and ends immediately after copying the validated result into guest memory. `elapsedMs` spans start-fetch through last chunk, not completion of install. `encoded` counts requests for the encoding, not a host-side witness. Scheduling, codec work, host callbacks and contention all included; not exclusive CPU time.

[Off](<bridge-round67/off/result.json>) failed after 300000 ms during cold (snapshot unavailable; last console line validated cache load, no merge observed). Before timeout, both full transfers and both readiness messages were recorded. Rust-src 3887104 bytes/60 calls, 255.945 ms inclusive. Target 74096640 bytes/1131 calls (1130×65536 + 40960), 3906.415 ms inclusive out of 4558.18 ms through last read. [On](<bridge-round67/on/result.json>) standalone completed: target 4166.330/3252.375 ms cold/reload; all 1131 requests per visit negotiated. Not a successful off/on pair. Neither source of the timeout nor any benefit from encoding is established.

## Task scheduling perturbation

`@oligami/browser_wasi_shim-threads` 0.5.0, [dispatcher](<../../../node_modules/@oligami/browser_wasi_shim-threads/src/shared_array_buffer/base_call.ts#L879-L892>) SHA256 34de536b28a865d31a33c894a226e1d1ffd58bb0b81927a79eec8792dd3850d5. After a successful scan it yields via `setTimeout(resolve,0)`. Timer nesting could contribute to repeated multi-millisecond waits. [Experiment](<../../../scripts/ci/probe_dispatch_yield.mjs>) changes that one call in a fresh copy of the instrumented **on** host, keeping a real task boundary via one-shot MessageChannel, with ports closed in the receiver. No change to selection, locks, cancellation or worker bytes. One alternative then one same-control repeat after the existing on capture. Initial copy setup failed EEXIST before browser start, corrected by letting cp create a new directory `channel-b` and preserving empty `channel`. [Exact substitution](<bridge-round67/channel-identity.json>). Second setup reached the measurement script but failed before launch because the output directory was already created. The final script lets the measurement script own it. Actual continuation verified both host hashes and ran `RUBRC_STARTUP_FRESH_EVIDENCE=1 RUBRC_DIAGNOSTIC_MEMORY_GUARD=1 node scripts/ci/measure_startup_diagnostic.mjs "$P/channel-b" "$E/channel-b"` then the same with `"$P/on" "$E/timer-repeat"`.

[Summary](<bridge-round67/dispatch-summary.json>) via `node scripts/ci/summarize_dispatch_probe.mjs "$E" "$P"`. Inclusive target reads (cold/reload ms): first timer 4166/3252, [message task](<bridge-round67/channel-b/result.json>) 1304/927, [timer repeat](<bridge-round67/timer-repeat/result.json>) 3974/2532. Complete instrumented end-to-end results respectively 47507/43475, 38894/34596, 47954/46813 ms. All exceed 30 s. The read difference merits follow-up if needed, but this is one local perturbation not proof of timer clamping, nor an estimate for the new producer. It affects the whole base-call dispatcher. Do not merge or change the producer for this result.
