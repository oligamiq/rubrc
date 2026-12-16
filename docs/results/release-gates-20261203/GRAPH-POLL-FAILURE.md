# Graph polling diagnostic interrupted by host OOM

2026-12-03 JST. Job bash-3c13abee7cc14cf6 completed exit1; result.json status fail, `waitForFunction failed: frame got detached`, no completed cold/reload visits and no pageerror. Last console entry is stdlib-cache loaded. No timing result can be accepted.

Follow-up read-only diagnostics: `journalctl -k --since '2026-12-02 23:34:00 UTC' --until '2026-12-02 23:50:00 UTC' --no-pager` saved graph-poll-kernel.log. Kernel at08:36:25JST reports global OOM, killed chrome PID3588937 in dsh-subprocess scope, anonRSS3245008KiB. Earlier journald memory-pressure notices present. This explains the browser detachment consistently; no evidence that the interval change caused memory pressure. Do not infer a graph-poll speedup, slowdown, deadlock, or analyzer correctness failure from this run.

Host snapshot graph-poll-host-state.txt saved after failure. Do not terminate unrelated user processes or change swap automatically. No blind immediate browser retry under pressure; need memory headroom verification and bounded monitoring before any repeat. Existing sourcecandidateCargo results remain completed prior runs; this failed probe adds no performance acceptance.

Current active job only CIwatchbash-3779f68ed4704256/run46986660946. Original frontend remains unchanged; interval-only copy remains diagnostic. Goalactual30snotachieved.
