# Debug prompt repaint regression and preview-only replay

2026-12-02 JST. Previous immutable candidate source8d384abb / run46880782147 stays unchanged. Failed captures preserved under run-46880782147/replay-evidence.

## Limited fix

`measure_cargo_interactions.mjs` now records `normalizeDebugPrompt` per new run, enabled only by existing explicit `allowDebugPrompt` option. Comparison removes only the exact anchored `[vfs-shell-debug] prompt:return tid=ThreadId(integer)` suffix, then requires the same absolute-directory prompt. Default and historical captures without this new field retain exact matching. Fresh whole-line marker, prompt after marker, runtime run/idle, generation, explicit failure detection remain required. No runtime/VFS/batching changes.

Tests cover bare→decorated and decorated→bare, wrong directory, unknown suffix/enter event/malformed thread ID, prompt before output, explicit nonzero exit. Both real OFF failures reproduce old rejection and pass only with the new explicit policy; saved failed records remain unchanged. A public-click contract fake exercises four clicks with bare baseline/decorated result and verifies the policy is persisted. Existing successful raw audits and summary tests also pass. Exact command: `node --test scripts/ci/measure_cargo_interactions_test.mjs scripts/ci/audit_cargo_capture_test.mjs scripts/ci/summarize_coherent_pair_test.mjs`; output prompt-normalization-tests.log. Fake/retained tests are not new performance measurements.

## Replay without rebuilding

Optional preview_run on the existing coherent-batching-pair mode skips both builds, accepts only a completed same-repository run with successful OFF+ON build jobs, downloads both artifacts from that run, verifies actual transport identities and sourceSha against run.head_sha, records separate harness SHA, runs regression tests, then executes the unchanged four-session ABBA/Cargo/cache/post-editor workload. No public deployment. Default empty preview_run preserves full-build path. Both YAML files parsed and scoped git diff check passed.

Planned dispatch: `gh workflow run stdlib-cache-ci.yml --repo oligamiq/rubrc --ref perf/memory-lock-batching -f mode=coherent-batching-pair -f preview_run=46880782147 -f memory_lock_gate_run=45130504077`. New measurement is separate from the failed original, never substitutes its missing observations. Release conditions remain unmet; no default enabling.
