# Native owner selection passed; private Wasm chain dispatched

2026-12-12 JST. Goal: reduce startup work without bypassing real completion or fresh errors. Baseline native restored audit 48769756425 vs [owner 48977868830](https://github.com/oligamiq/rubrc/actions/runs/48977868830) attempt 1 at e28d92c7b2883ad9b1e945e57d9955bb64ddf84d, same pinned analyzer, host nightly and 328-byte sample. See [configuration](LANG-OWNER-ROUND62.md). Retrieve using `gh run download 48977868830 -n native-restored-request-audit-48977868830 -D docs/results/release-gates-20261203/lang-owner-probe-48977868830`; metadata via `gh api repos/oligamiq/rubrc/actions/runs/48977868830 --jq '{status,conclusion,headSha:.head_sha,attempt:.run_attempt,url:.html_url}'`. Local gh lacks watch --compact and run view --json attempt; the watch and REST fallback are complete. No local watch running.

Run `python3 scripts/ci/audit_lang_owner_native.py` at repo root. [Independent report](lang-owner-probe-48977868830/independent.json) PASS including production, combined clean and diagnostic patches, toolchain, generator project, transcript phases (graph 151, open 152, shutdown 163), and query comparisons. Five semantic tests passed, generator exit 0. 20 std crates, 0 recomputed defmaps, no changed inputs. Nine inlay hints, Vec(alias list, vector), v3 E0308 expected i32, found &'static str. No reported worker panic, no dropped events. Post-graph WillExecute counts:

| Ingredient | baseline | owner |
|---|---:|---:|
| AttrFlags::query_ | 22845 | 2811 |
| ImplItems::of_ | 1140 | 32 |
| TraitItems::query_with_diagnostics_ | 353 | 212 |
| parse | 620 | 233 |
| crate_lang_items / lang_items | 17 each | 17 each |

The final queries still execute; no owner scan name recorded in the window. Counts include background work, not exclusive costs, CPU time, or browser time. The strengthened driver rejects empty inlays or stderr panic without changing the request sequence. No inference that native cache bytes can be used in Wasm.

## Browser and Cargo harness

Default-false owner option passed to each phase, enabled only for `lang-owner-startup-candidate`. It requires same-run source, startup mode, batching on and the original pinned impl patch. Exact verified clean diff 73db09c3d472c572667ef5c1d53f92f79be47d06249be6156b2f8b9ba9387e3e, plus incremental diff 022dd0b464360b2d545ef1ef6063473cdb7bf539285b5b599ece9bb2364a43f3 from separate index. Previous-phase and Cargo final/component checks bind both; original WVL and optimizer checks retained. No deployment or default behavior change.

Node v24.22.2: `node --test scripts/ci/{audit_impl_index_patch,audit_lang_owner_patch,audit_wvl_order_patch,audit_cargo_producer,audit_startup_archive_binding,audit_finish_continuation}_test.mjs` [15 passed](lang-owner-identity-tests-round63.log). Four modified workflows parsed with PyYAML, shell steps checked with bash -n, explicit flags verified; no actionlint installed. First rehearsal with symlinked scripts did not invoke path-guarded Node CLI, so disregard the continuity claim from that log. [Corrected direct CLI verification](lang-owner-direct-cli-round63.log): shallow disposable pinned analyzer checkout, real copied scripts, execute exact impl and language-owner steps with bash -eo pipefail, duplicate logs as prior phase, require parsed audit JSON and unmodified real index, corrupt prior delta and require rejection. This is not a hosted checkpoint result.

[Private producer 48978968051](https://github.com/oligamiq/rubrc/actions/runs/48978968051), SHA 789bbe6de5f0535e75837e6caba468c051d3e324, launched 2026-12-12T13:19:02Z with `gh workflow run stdlib-cache-ci.yml --ref perf/lang-owner-startup-20261212 -f mode=lang-owner-startup-candidate`. Do not cancel by dispatching another mode on this ref. No browser result yet. Require seed/lower/component/finish identity, exact Wasm cache and strict cold and reload readiness. Retain artifacts locally before expiry (optimizer 3 days, preview 7). Then use a separate branch for final-candidate-cargo against the same producer/attempt/archive; previous Cargo medians do not apply.
