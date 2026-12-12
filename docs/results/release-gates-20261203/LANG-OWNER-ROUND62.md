# Lang-item owner index: native verification dispatched

2026-12-12 JST. The prior full-result cache (CI 48822424198) failed on a real inlay request after five green tests. See [failure](LANG-ITEM-ID-FAILURE-ROUND61.md). It is rejected. No Salsa assertions are disabled.

## Experiment

Run [48977868830](https://github.com/oligamiq/rubrc/actions/runs/48977868830) started 2026-12-12T13:07:18Z on `perf/lang-owner-cache-20261212`, commit `e28d92c7b2883ad9b1e945e57d9955bb64ddf84d`, via `gh workflow run stdlib-cache-ci.yml --ref perf/lang-owner-cache-20261212 -f mode=lang-item-cache-probe`. Isolated native experiment only. No deployment or browser build. No local watcher; check this run directly. Artifact `native-restored-request-audit-48977868830`.

Only the new `lang_item_owners` search memo persists in addition to the established index patch. It selects definition-map declarations and inherent impls that own a lang attribute directly or on a child, keeping scan order. The original crate-local and transitive results are live queries, not serialized. Trait and impl associated items and enum variants are recreated with the native query APIs; manual resolution and merging still run. This trades some rework for correct IDs. It does not assume that every child creator's diagnostics are safe to serialize.

The test measures reuse of the persisted owner scan rather than the intentionally live result queries. It checks target equality, dereferences a trait-associated type, a manually resolved trait method and a variant after revision changes, and adds an attribute to a previously non-selected owner before testing removal. Driver now rejects empty hints and any stderr worker panic even on otherwise successful protocol responses. No performance inferred.

## Local validation and reproduction

`python3 scripts/ci/probe_native_restored_requests_test.py` passed 11 tests, including both new negative cases. `lang-owner-driver-round62.log` and `lang-owner-composition-round62.log` record results: patched selected files in a temporary directory, checked double-application refusal, parsed composed Rust files with `rustfmt --edition 2024 --config skip_children=true --emit stdout`, parsed workflow YAML, and ran `bash -n` on shell steps. No local Rust typecheck. `git diff --check` passed for the code.

A shared-object clone initially failed the exact Git diff hash check; it was not used. A disposable `git init` + `git fetch --depth=1 <local analyzer> 07e8d30e340e504655ebace245a8df17f7f91fbf` + detached checkout matched the CI reference bytes. Apply `python3 scripts/ci/prepare_impl_index_candidate.py <checkout>` then `python3 scripts/ci/prepare_lang_item_candidate.py <checkout>` then `python3 scripts/ci/prepare_restored_request_audit.py <checkout>`. After each step run `git -C <checkout> diff --check` and hash `git -C <checkout> diff`. Results:

- Impl only `08d36d83a4193e73a43a1970602dbec78e1c3c2c4c8f9ae07aae835295ce067e` (byte-identical to prior hosted production patch).
- Combined clean `73db09c3d472c572667ef5c1d53f92f79be47d06249be6156b2f8b9ba9387e3e`. `node scripts/ci/audit_impl_index_patch.mjs docs/results/release-gates-20261203/lang-owner-round62-reference` passed.
- With audit only, before test facade `7868abfc99603909bcc3116cfe89033be958eefc5c3ca54a7f509a811501ad94`.

Require hosted patch match, native invalidation tests, same-binary sysroot roundtrip, real LSP witnesses, phase audit and comparison with 48769756425 before any browser promotion. Check owner scan counts rather than expecting the live result queries to disappear. No new timing or Cargo evidence; goal remains open.
