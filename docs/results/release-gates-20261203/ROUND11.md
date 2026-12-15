# Same-host control and dominant remaining phases

2026-12-03 JST. UnchangedONcontrol completed exit0, cold107634.93ms/reload98155.37ms. Single-init112688.18/94270.37ms. Activation reduced14.58→8.68s and14.23→8.90s, but fullcold slower and reload onlyslightlyfaster. One sequential sample each, not robustspeedclaim. Neither30s. single-init-comparison.json stores numbers.

Both have sysroot stage36–39s; semantic-warming ~27–30s. Readiness code inspected: waitForCrateGraph poll interval5000ms then strict didClose/didOpen, waitForSemanticReadiness. No change totheseacceptanceconditions. Existing crates/vfs-shell/src/sysroot_extraction.rs has opt-in sysroot-read-coalescing64KiB readcache with cancellation/boundederrorbehavior. Current build script shell_features onlydebug-log(dev) ornone(strong), so coherent dev candidate didNOTenablecoalescing. Potentialnextsourcebuild shouldtestcoalescing plusnon-debug/prod optimization, not assume frontendflagalonecanreach30s.

Trace-off diagnostic started aftercontrolfinished: bash-f15b6f05f17e40ee, outputtrace-off-diagnostic. Onlyactivebrowser. NextcollectthenpublicCargo clipboardprobe, exactsourceverifiedbeforeclick. Need preservenewrawscreenshots/results and scopedcommit.
