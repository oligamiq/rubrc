# Historical successful final build had significant memory pressure

2026-12-04 recovery round14. Read checkpoint-finish-evidence/core-optimization-time.txt and strong-resource-monitor.log (old successful candidate, NOT current run). Parsed all445 host-memory samples with /^Mem:/ and /^Swap:/, retained units MiB from free -m. Observed host15983MiB, minimumavailable108MiB, maximumswapused18585MiB. Timed finalcoreoptimizer maxRSS15561664KiB, elapsed40:39.72, exit0. Saved retry-historical-memory-pressure.json.

Memory pressure is a concrete historical risk, but these records do not diagnose failed47177831619 attempt1. Host/RSS extrema are not simultaneous and cannot be summed/subtracted to derive a safe limit. GNU time Swaps:0 is not evidence of no host swap use; monitor shows real host usage. Do not cap memory arbitrarily or change attempt2 while running. If communicationlossrepeats, consider resource isolation with live evidence and retain same source/optimizer output identity validation. No code/config changes this round.

Onlywatchbash-c3e3afb601634ae5 active; no additional remotepoll/retry. Startup30s/newCargo pending.
