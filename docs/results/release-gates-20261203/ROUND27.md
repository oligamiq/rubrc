# Four-thread probe completes the bounded thread-count investigation

2026-12-03 JST. Baseline source preview46938130534 verified231filesagainstarchive in round25. Diagnostic preparation: node scripts/ci/prepare_analyzer_threads_diagnostic.mjs target/release-gates-20261203/source-candidate-46938130534 target/release-gates-20261203/analyzer-four-thread 4; node scripts/ci/measure_startup_diagnostic.mjs target/release-gates-20261203/analyzer-four-thread docs/results/release-gates-20261203/analyzer-four-thread. Jobbash-460df5e9bcf44601exit0,collected. No overlappingbrowserworkloads. SameChrome150/HC4/1280x900. Core/cache/readinessnotchanged.

Newverify_thread_diagnostic.py verifiesexactonceexpectedexpressionreplacementandall230otherfilesunchanged,nomissing/extrafilesexceptdeclaredmetadata. Both1threadand4threadverified(identity.json). Source-basedproductionidentitynotclaimed. summarize_analyzer_threads.mjs re-auditsactualinteractions,requireschronologicalnonoverlap+samebrowser,combinesactivation+semanticratherthanacceptingphasemigration.

Fourthreadactualcold/reload91.062/58.904s;activation+semantic43.600/38.282s. Twothreadcontrol75.690/64.397s;activation+semantic42.261/37.150s. One86.344/59.035s;combined40.750/40.417s. Allover-budget,nobrowsererrors. Unbalancedonebrowserperarm,novarianceestimate; no reliableimprovementfromthreadknobalone. Bothdirectionstested, stopthread-countprobeswithoutchangingdefault. Rawresults/screenshots/identity+analyzer-thread-comparison-all.jsonsaved.

Alsocheckedcontrolconsole:matchingstdlibcacheloaded~34.35MiB,decode~2.0s,mergedactivation10mspervisit,nomissingcacheevidence. Remaining~37sactivation+semanticnotexplainedsolelybycachedecode. No change tocache/readiness basedonthis.

OnlyactivejobCIwatchbash-3779f68ed4704256run46986660946. Awaitcheckpointoptimizerartifact/completion,notanotherthreadprobe. Goal30sunmet,currentdevCargoaudited;finaloptimizedCargoawaitsnewcandidate.
