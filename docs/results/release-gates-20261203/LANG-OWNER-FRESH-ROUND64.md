# Fresh diagnostic and same-condition Cargo rehearsal — NOT a new candidate timing

2026-12-12 22:30 JST. At source 1dc8b6fe plus this harness diff, [owner producer 48978968051](https://github.com/oligamiq/rubrc/actions/runs/48978968051) is still building its seed. Source 789bbe6de5f0535e75837e6caba468c051d3e324; exact owner patch, WVL change and phase contract passed. No timing available from it. Do not dispatch another job on the producer ref. No local jobs pending.

## Real browser rehearsal on the retained OLD archive

[Evidence directory](lang-owner-fresh-rehearsal-round64/). Node 24.22.2, local Linux Chrome/150.0.7871.24 headless, 1280×900, hardwareConcurrency 4, existing memory guard (minimum observed available memory in raw startup/result.json). Producer 47177831619 attempt 2, archive SHA ed71c26c93fb71342bf2417ab51b12d37ed72b92da93f5bab2ff6e8426da1b0a; 234 exact files verified. Commands from repo root (use fresh output directory for reproduction):

```sh
T=target/release-gates-20261203
A="$T/deterministic-preview-47177831619-attempt2/preview.tar.gz"
R="$T/deterministic-candidate-47177831619-attempt2"
D=docs/results/release-gates-20261203/lang-owner-fresh-rehearsal-round64
sha256sum "$A" > "$D/downloaded-preview-sha256.txt"
python3 scripts/ci/verify_preview_archive.py "$A" "$R" "$D/identity.json"
RUBRC_STARTUP_FRESH_EVIDENCE=1 RUBRC_DIAGNOSTIC_MEMORY_GUARD=1 node scripts/ci/measure_startup_diagnostic.mjs "$R" "$D/startup"
```

Capture job bash-69752cafda4d4beb collected exit 0. First offline identity comparison refused different literal roots: local target points to /mnt/xubuntu-extra. Checked realpathSync(raw.root) equals verified identity.root and passed this canonical root in memory; raw capture unchanged. The diagnostic harness now records the canonical directory at launch. `bindStartupArchive` on the producer and rehearsal hash records plus original startup result reproduced the previous Cargo binding byte-for-value. `auditFreshStartup` on canonicalized result, identity and binding yielded [fresh audit](lang-owner-fresh-rehearsal-round64/fresh-startup-audit.json).

Cold 43,200.927347 ms and reload 41,616.624098 ms: **both over 30s**. These are local rehearsals only; do not attribute them to the new implementation or directly compare to hosted numbers. Model version 28→72 on each edit, main-document publication count 9→25 cold and 8→22 reload. Before: incomplete std:: source and no matching type error. After: exact invalid assignment and newly displayed `expected u32, found &'static str`; overlay DOM absent at both snapshots. Reload had an additional syntax marker retained in raw evidence. UI publication count and model version are not proof of the exact LSP wire version. Both timings include screenshots and restoration. No trace injection or readiness changes.

## Same conditions

`node scripts/ci/audit_cargo_conditions.mjs docs/results/release-gates-20261203/index-cargo-47271816806 "$D/prior-cargo-audit.json"` reproduced previous 83 public resources, serial ABBA with distinct markers and candidate four-run compile pattern via raw terminal snapshots, expected source, session boundaries, exact harness, nonce barriers, target, memory guard and quiet preparations. This is an audit of the old benchmark only. Fresh HTTP GET of https://rubrc.pages.dev/ returned 200, 3867 bytes matching the saved entry; all 83 assets must still match before a new comparison. External sysroots remain product-specific.

`node --test scripts/startup_interaction_measurement_test.mjs scripts/ci/{audit_fresh_startup,audit_startup_gate,audit_startup_archive_binding,audit_cargo_conditions,audit_cargo_producer,audit_public_ui_cargo,summarize_published_cargo_pair}_test.mjs` passed 22 tests including stale/mixed/overlap rejection. YAML parse and bash -n passed. Final comparison workflow now rechecks the verified owner's exact archive after ABBA and four runs, with no candidate-only warmup before ABBA. It reports replay and producer times separately without rejecting a valid over-budget capture as missing evidence. A successful comparison job alone does not satisfy 30s.

Next: retrieve checkpoint outputs and independently verify them. When ready, dispatch final-candidate-cargo with preview_run=48978968051 on a dedicated comparison ref containing this harness. Do not reuse the old Cargo results for the new archive.
