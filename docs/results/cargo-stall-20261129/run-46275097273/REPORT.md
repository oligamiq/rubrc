# First valid entry-clear intervention: initial + unchanged succeed, edited run fails

Run46275097273 at56be811d,2026-11-29. Corrected regenerated productionBrotli transport; decodedSHA metadata matches patchedcore. Onlycorechange prepends flag9=0 to rustc threadentry185192. No tracing/flag suppression elsewhere. Original baseline consistentlyinitial180stimeout; this candidate initial andunchanged complete. This is causal evidence for stale per-worker flag interfering with childentry, but only one validcandidate trial, no productionfix yet.

|operation|observation|marker ms|prompt ms|poll-complete ms|
|---|---|---:|---:|---:|
|initial|freshBASE338350 thenprompt|2798.330|2954.745|3006.176|
|unchanged|freshBASE338350 thenprompt|1139.930|1186.475|1244.776|
|edit|noEDIT348551 marker; timeout|—|—|180001.490|

exitCode=null throughout; interaction evidence NOT explicitexit0/releasegate. Samegeneration/target, expectedsource unchanged, runtimeRun→idle. pageerrors: DOMException InvalidStateError Failed to execute postMessage on BroadcastChannel: Channel is closed. Post-timeout main now shellwaitfunc240807, all returned rustc childworkersflag0,stderrdequeempty. Not same originalrustc MPMCpark. Need inspect thirdrun terminal and channel lifecycle before blaming compiler; runtimeidle onlydispatchack.

Editor cold34952.569ms, still>30s; Q4transport differs from retainedbaseline compression so not valid startupcomparison. No cargo nonregressionclaim against deployedsource; no publicrelease.

Rawresult/stall/screenshots retained; cargo-runs-summary.json preserves timings/assertions without large terminals. summary.json keeps page/Cargoerror,stderr,workerflags. Next repeat correctedcandidate and diagnose closedBroadcastChannel lifecycle, then scoped production-sourcefix outside pinnedWVL plus regressions and comparison. All jobs collected.
