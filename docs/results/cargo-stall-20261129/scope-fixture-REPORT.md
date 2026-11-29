# Tiny shared-memory debugger fixture verifies value recovery

2026-11-29JST. scripts/ci/wasm_scope_fixture.mjs generates one64KiB shared memory, exported global123456, run(addr=256) stores42 then waits expected42 indefinitely. Only generated fixture served on ephemeral localhost port; server closed at end. No project GUI replacement/data used.

Commands:
```
RUBRC_CHROME_PATH=/usr/bin/google-chrome node scripts/ci/wasm_scope_fixture.mjs docs/results/cargo-stall-20261129/scope-fixture-bounded
node --test scripts/ci/cargo_stall_probe_test.mjs scripts/ci/measure_cargo_interactions_test.mjs
```
Chrome157.0.8103.78 local: both modes captured. Late Debugger.enable(afterrun started) => Wasm module scope only, locals JSON empty; globals JSON successfully unwraps123456. Early enable(before instantiate/run) => local addr256/expected42 visible, globals123456. Therefore prior missing locals is reproducible diagnostic limitation, not absent runtime state. Browser150hosted must still verify global method; don't assume exact Chrome parity.

Initial attempt failed missing pinnedChrome150 (scope-fixture/result.json). Installed system browser used explicitly rather than silently. Second attempted recursively reading all values hit unsupported property id; preserved scope-fixture-system/result.json. Guarded fixture captured but too much global JS environment; subsequent bounded fixture filters scope types. No blind retry of app until technique validated.

Next app probe uses JSON globals on first6Wasmframes and disassembled exact-core offsets to read TLS848/threadpark28 at physical base in descriptor1121844 (readlock1121964). At most32stackwords+12threadwords+8TLSwords, boundschecked read-only. Native synthetic memory test verifies arithmetic,invalid-address guard. This bypasses need to change runtime compilation/debugging timing; no early debugger attached to huge app. No production ABI/API claim, memory snapshots sequential/non-atomic.
