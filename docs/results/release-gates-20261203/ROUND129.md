# Re-audit saved public Cargo evidence with current audit implementation

2026-12-04 JST. No new browser measurement. Imported summarizePair from scripts/ci/summarize_published_cargo_pair.mjs and auditPublicUiCargo from scripts/ci/audit_public_ui_cargo.mjs. Inputs: final-cargo-47069515441/cargo-abba and candidate-four-run/result.json. Current harness HEAD6e47402f. Saved complete output round129-prior-cargo-reaudit.json. Command exited0.

Observed old candidate: initial medians public6697.617611ms/candidate4005.9147235ms (40.19% faster); unchanged public1208.380801ms/candidate1368.7899115ms (13.27% slower). Same-environment/harness/source-shape and saved witness checks pass. Four-run auditPASS compilepattern true,false,true,false. Descriptive two visits/product, not statistical proof or universal speedup. These results MUST NOT transfer to new candidate47177831619.

Active managed watch remains bash-0519e71a75314f02; no repeated wait/status calls this round. New candidate startup and Cargo still pending. Goal30s unmet; prior startup42.81/41.60seconds. On notification collect completed build evidence then verify exact continuation and preview identity before testing.
