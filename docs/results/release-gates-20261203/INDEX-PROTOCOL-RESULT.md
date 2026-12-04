# Protocol trace identifies long post-reopen diagnostics window

2026-12-04 15:24JST recoveryround33. CI47280115101SUCCESS;watch/downloadcollectedexit0, noactivejobs. Artifacts index-protocol-47280115101. summarizeProtocolTrace strictcomplete/errors[]/no dropped/nonmonotonic/duplicatePASS; fourtraceanalysistestsPASS index-protocol-analysis-tests.log. Instrumented latencies are enqueue→receive incltransport/queue, NOT CPU or acceptance.

Separateuninstrumentedstartup strictaudit cold33895.316870ms/reload34108.587896ms stillOVER30 (samepayload;no productchange). Retainprevious45.07/42.40 and35.31/34.80 variability.

Tracedcold: initialdidOpen13112ms,diagnosticsv1at19139;didClose20220,secondopen20289;unversionedcleardiagnostics20291NOTfreshproof;freshv1diagnostics28741,ready29060. Reloadinitialopen14439,freshdiag20166;close21401/open21415;freshdiag29713,ready30050. Thuspostreopenfreshdiagnosticswindow~8.45/8.30s. ConcurrentcodeAction~8.61/8.56s,inlayHint~8.72/8.62s, codeLens/folding~6.9/6.5s. TheirlatenciesOVERLAP;donotsumorattributeCPUexclusivelytooneprovider. 67refreshtriplets and72didChange counts span wholecaptureincludingtypingfunctionalwitnesses, NOT startupstormproof.

Next inspect analyzer didClose/didOpen invalidation and why frontend deliberatelyreopens aftergraph. Hypothesis duplicatework/revisioninvalidatescache, NOTyetcausalproof. Mustpreserve latestdocument diagnostics/inlayhint + actualstdcompletion/typeerrorgate; cannot justremoveclose/open orreuseprediagnostics without synchronizationproof. Compareolderprotocol/providerexperimentsbeforeproposing. CPUrecursive198941stillunnamed. Goal30s unmet;Cargo completeforunchangedcandidate47%initialgain/18%unchangedregression.
