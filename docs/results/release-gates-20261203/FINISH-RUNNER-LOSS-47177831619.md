# Final runner communication loss — candidate incomplete

2026-12-04 09:27 JST. Managed watcher bash-0519e71a75314f02 collected exit1. Run47177831619 completed failure; finish job144663688017 failed without an individual step marked failure. GitHub check annotation states: "The hosted runner lost communication with the server. Anything in your workflow that terminates the runner process, starves it for CPU/Memory, or blocks its network access can cause this error."

Raw evidence: finish-47177831619-job.json and finish-47177831619-annotations.json. Retrieved via gh api repos/oligamiq/rubrc/actions/jobs/144663688017 and check-runs/144663688017/annotations. Job started2026-12-03T22:48:42Z, ended2026-12-04T00:25:49Z (~97min). Job logs endpoint actions/jobs/144663688017/logs returned HTTP404/exit1; finish-47177831619-job.log may be empty and is not evidence of successful work. No blind repeated download or rebuild.

Artifacts API: seed/lower/component logs+caches only; no finish logs/cache/preview/startup result. Communication loss is observed; OOM/CPU starvation/network failure are possibilities listed by GitHub, NOT established root causes. This is not proof of a compiler error or another continuity failure, nor proof that the unfinished build would succeed.

Verified seed/lower/component remain valid as recorded in ROUND250. Final continuation and coherent cache/preview generation remain unverified; startup30s and new publicCargoABBA/fourrun cannot be measured. Existing startup42.81/41.60 remains overbudget. Goal NOT complete.

Recovery next step: inspect resource limits and final-stage workloads, then consider retrying only failed finish/dependent measurement at exact original source, reusing verified same-run component checkpoints. Preserve first-attempt failure and bind run_attempt in subsequent evidence; revalidate bytes and source on reuse. Do not restart seed or waive continuity checks. No retry dispatched in this notification turn. No active managed jobs remain known.
