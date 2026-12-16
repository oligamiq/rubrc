# Round 65 — sysroot JSON wire isolation, not acceptance

2026-12-12 UTC / 2026-12-13 JST. Local Linux x86_64, Chrome 150.0.7871.24 headless, Node 24.22.2, Deno 2.9.7, Bun 1.4.2. Old deterministic producer 47177831619 attempt 2 only, **not** the running owner-index candidate. No deployment or default-on change.

## Rationale and limits

The earlier local cold run reported rust-src ready at 1797081943619.515 and target ready at 1797081947891.73, gap 4272.215 ms. The two events are observations of guest states, not timers around exclusive transport or extraction. The shell holds a single load lock, appends rust-src bytes and mounts the image, and extracts the target tar. The host sends slices as arrays of numbers across a synchronous JSON call. Probe a change to the encoding only; do not bypass any archive read, validation, write, mount, cancellation, lock, overlay, completion or diagnostic. The 64 KiB refill is feature-gated; the probe does not assume all calls are that size. Initial uncertainty includes target file writes, scheduling, and sample variance.

## 1. Exact bundle substitution: rejected incomplete

Harness e96a6d3674f36e4c34132b5adc439d499f35b9d6 plus the [probe](<../../../scripts/ci/prepare_sysroot_wire_probe.mjs>) committed in d9f6bc21. Inputs and three byte substitutions in [input](<sysroot-wire-round65/input.json>) and [variant](<sysroot-wire-round65/variant.json>). The remaining 231 files were compared byte-for-byte. No source archive mutation. Chrome native strict Base64 used directly with no negotiation in this throwaway copy.

```bash
T=target/release-gates-20261203; D=docs/results/release-gates-20261203/sysroot-wire-round65
R=$T/deterministic-candidate-47177831619-attempt2; P=$T/sysroot-wire-round65
python3 scripts/ci/verify_preview_archive.py "$T/deterministic-preview-47177831619-attempt2/preview.tar.gz" "$R" "$D/input.json"
node scripts/ci/prepare_sysroot_wire_probe.mjs "$D/input.json" "$P" "$D/variant.json"
export RUBRC_DIAGNOSTIC_MEMORY_GUARD=1 RUBRC_STARTUP_FRESH_EVIDENCE=1
# 1-off R, 2-on P, 3-on P, 4-off R; stop at first failure
node scripts/ci/measure_startup_diagnostic.mjs "$root" "$D/$arm"
```

[All attempted runs](<sysroot-wire-round65/incomplete.json>): [off](<sysroot-wire-round65/1-off/result.json>) 35825.201/35248.154 ms. [Direct substitution](<sysroot-wire-round65/2-on/result.json>) cold ready 29892.181 but end-to-end **32669.723 ms**; reload timed out after 300 s. No substitution of ready times, no ABBA estimate. Both sysroots and cache load/merge logged twice. On reload the last retained worker log was thread 17; no measured failure phase, so do not infer a particular deadlock, transport cause, or correctness from successful mount. Minimum sampled available memory 7223568 KiB for the failing arm. Observed ready gaps off 3711/3662 and on 904/2809 ms are not exclusive CPU times.

## 2. Compiled negotiated version, separate experiment

Source `d9f6bc21d73dc29c0c7f5b708b0243a46175ac57`. Request per read only if `VITE_RUBRC_SYSROOT_BASE64=1` and native decode available; host falls back to the normal array when native encode unavailable or request omitted. Native strict final quantum, encoded size bound and existing exact decoded length check before Wasm write, same cursor. Diagnostic captures state *only after* failure under separate 3 s bound; no deadline extension or success-path wait change. [Wire tests](<sysroot-wire-round65/deno-wire.log>) 4 pass `deno test -A page/src/sysroot_wire_test.ts`; [regressions](<sysroot-wire-round65/deno-regressions.log>) 57 pass `deno test --no-check -A page/src/{sysroot_protocol,sysroot_archive_store,sysroot_archive,vfs_readiness}_test.ts`. Node fresh-startup and trace-policy tests 4 pass. No assertion disabled in the runtime.

In a new disposable directory under target: `git archive d9f6bc21 -- page lib scripts package.json | tar -xf - -C "$W"` (earlier command including an untracked root lockfile failed before build), link existing root, page and lib node_modules when present. Copy retained deterministic finish generated adapter and decoded core to the disposable VFS bindings, not the working tree. Run from there with absolute paths:

```bash
SOURCE_SHA=d9f6bc21d73dc29c0c7f5b708b0243a46175ac57 RUBRC_SYSROOT_WIRE_PAIR=1 VITE_RUBRC_MEASUREMENT_TRACE=0 node scripts/ci/prepare_frontend_pair.mjs "$R" "$W/page/src/worker_process/vfs_bindings/vfs.core.wasm" "$T/wire-pair-d9f6bc21"
# Original repo; stop at first non-zero measurement or failed auditFreshVisits.
D=docs/results/release-gates-20261203/sysroot-wire-source-round65
export RUBRC_DIAGNOSTIC_MEMORY_GUARD=1 RUBRC_STARTUP_FRESH_EVIDENCE=1
for arm in 1-off 2-on 3-on 4-off; do node scripts/ci/measure_startup_diagnostic.mjs "$T/wire-pair-d9f6bc21/${arm#*-}" "$D/$arm"; done
node scripts/ci/summarize_sysroot_wire_pair.mjs "$D" "$T/wire-pair-d9f6bc21"
```

[Vite 8.1.3 log](<sysroot-wire-source-round65/build.log>), [matching core, adapter, source, cache and memory](<sysroot-wire-source-round65/identity.json>). Both builds use single project initialization, deferred document off. Both worker bodies identical after normalizing the flag literal and fingerprinted thread URL. Fresh Chrome per session, navigation then same-browser reload, serial, 4 advertised hardware threads, 1280×900. Local diagnostic, not an immutable public comparison. Background download of hosted seed artifact may add noise.

**Outcome: rejected incomplete before enabled arm.** [First off result](<sysroot-wire-source-round65/1-off/result.json>): cold 58034.298 ms; reload captured `vfs-starting`, overlay visible, crate graph false, 300 s timeout. Console reported `WebAssembly compilation aborted: Network error: Failed to read from a ReadableStream.` then `AggregateError: runtime cleanup failed`. No reload sysroot calls. This is a distinct failure before wire use, not an explanation of the direct probe's later timeout. No new comparison estimate. Minimum available 7509940 KiB. The summary requires the four complete sessions and was not issued. Keep off by default. Next: diagnose the compressed stream failure separately, without relaxing size or cache checks.

## Independent owner candidate

[Run 48978968051](https://github.com/oligamiq/rubrc/actions/runs/48978968051), attempt 1, source 789bbe6de5f0535e75837e6caba468c051d3e324. [Status](<lang-owner-48978968051/status-round65.json>) and [artifacts](<lang-owner-48978968051/artifacts-round65.json>): seed passed, lower accepted prior audit and exact patch continuity. `gh run download 48978968051 -n lock-build-batching-on-seed -D "$D"` followed by `node scripts/ci/audit_{impl_index_patch,lang_owner_patch,wvl_order_patch}.mjs` individually on that directory, all pass. [Hosted shape](<lang-owner-48978968051/seed/checkpoint-audit.json>): 8 fresh outputs, next key 78e3680bfa2f175e16cc798af92c98057d226ded8c3e5921e31134cfb142c150. [Independent output verification](<lang-owner-48978968051/seed/independent-checkpoint.json>) PASS, `cmp` identical with hosted audit. Local cache `target/release-gates-20261203/lang-owner-48978968051/seed` from `gh run download 48978968051 -n checkpoint-batching-on-seed -D "$cache"`; `node scripts/ci/audit_optimizer_checkpoint.mjs "$D" "$cache" 789bbe6de5f0535e75837e6caba468c051d3e324 seed 8 "$D/independent-checkpoint.json"`. Lower still building 15:32:18 UTC. Not a final preview. Do not dispatch on that producer ref.
