# Graph polling 500ms: no consistent startup improvement

2026-12-03 JST. CI46998508427 success, harnessb673d3a7, fixedsourcepreview46938130534/archiveSHA3fe09abe8c58bf06cae9c84fb4cf3ad021c7be4f40830b37b98212540cb8cdf4. Rawartifact graph-poll-ci-46998508427 containsall8navigationcaptures/screenshots,CIidentity,interventionandoriginalsummary. Download/watchcollectedexit0. CurrentindependentpureauditorrerunonrawcapturesPASS(independent-summary.json),provenanceauditPASSmatchingarchive231filesandoriginalJSsha. Chrome150.0.7871.24/HC4/1280x900; separate hosted runner from optimizer. Original-fast-fast-original serialfreshbrowsers,eachcold+reload. Guardedsampling2sminimumavailable10.05GiB+,no pageerrors/guardfailures.

| navigation | original(ms) | 500ms(ms) | originalmedian | fastmedian | ratio |
|---|---|---|---:|---:|---:|
| cold | 50872.20,48887.09 | 48582.48,48092.02 | 49879.65 | 48337.25 | 0.9691 |
| reload | 48223.13,46483.39 | 48814.28,47039.95 | 47353.26 | 47927.12 | 1.0121 |

All8actualcompletion+diagnosticgatesover30s. Initialmedian~1.54sfasterbutreload~0.57sslower;2visits/arm/navigationdescriptiveonly. Activation+semanticcombinedoriginal~31.34–33.38s,fast~32.67–33.61s,notmateriallyreduced. Fastergraphdetectiondoesnotremovesemanticwork;earlierphasedetectionmaymoveaccounting. No proofevery5swaswastedandnosource/defaultintervalchangeadopted. Thisexperimentcompleted,bundlehacknotreleasecandidate. Do not repeat under localOOMconditions.

Remainingaction: optimizerCI46986660946lowerstillrunning. Awaitactualoptimizedpreviewbefore30s/Cargoacceptance. ExistingsourceCargoalreadydone. Singlefinalstartupcriterionremainsunchanged.
