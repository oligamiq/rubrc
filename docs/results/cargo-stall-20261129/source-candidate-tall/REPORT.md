# Rebuilt source candidate: all three Cargo workloads completed

2026-11-30JST. SourceCI46296735187 checkout6c935d0d, opt-in rustc-worker-entry-reset+workspace-write-mtime; immutableWVL baseline (no waiter-aware/batching). Core49bc33c27106c59fa42459e1ba936a666eca1dd15d735056e4dfa5f1afbf60aa verifiedfromactual5Brotliparts. No furthercorechanges. LocalChrome157.0.8103.78, hardwareConcurrency4, viewport1280x12000 setbeforeload tokeepverboseoutput, originalstrictfreshcountcriterionunchanged. Harness4367a9d3+viewportoption nowd61326f3. Command:

```
PUPPETEER_EXECUTABLE_PATH=/usr/bin/google-chrome RUBRC_DIAGNOSTIC_VIEWPORT_HEIGHT=12000 RUBRC_CARGO_DEBUG_PROMPT=1 RUBRC_CARGO_EXACT_CORE_STATE=0 RUBRC_CARGO_STALL_DIAGNOSTIC=1 RUBRC_MEASURE_CARGO=1 timeout --signal=TERM --kill-after=15s 1800s node scripts/ci/measure_frontend_pair.mjs target/cargo-lifecycle-46296735187/pair docs/results/cargo-stall-20261129/source-candidate-tall
```

Result complete, process0, no pageerrors. Initial10470.303ms, unchanged3273.262ms,edit3235.439ms. VFSacktrue each, samegeneration/target, runtime run→idle each, freshwholelineBASE count0→1 then1→2, EDIT0→1, identicalreturneddebugprompt aftereachmarker. exitCode=null (DOM/publicinteractionobservation,notguestexitcertificate). No DOMclear,privateexecutionhook,clean,cache reset, or analyzer shutdown. Sourcechangedonlyexpectededit; editexpected348551 instead338350. Sourceentryresetinitialnow3localtrials includingprior2partialruns. Combinedsourcecandidatefunctional efficacy supported, cannot attributealltimingtoentryreset alone.

Important: unchangedrun actuallyprints NEW Compiling line (freshness-and-compilation.json) andCargo2.88s, NOTcachednoop. Source-onlyrealtimeclockmismatch reproducedinactualWVL7tests. Therefore candidateNOTreadyforadoption, nochangelessnonregressionclaim. Fullmutableclocksemantics remainswork. NativeCargoanchorfixtureindependently provesolddepinfocausesunneededrebuild; don'ttreatnativeclockresultsasguesttiming.

Editorcold217114ms/reload204164ms, both30sgateFAIL. Viewport+localhardware+devassembly+Chromeversion differfromretainedoptimizedcore; timingsNOTcomparable. NoOFF/ONpairedcomparisonyet. NoLSPmalformedframeoccurredthisrun, butpreviousfailuresnotresolved/suppressed. PostrestorationlongtermLSPhealthnotmeasured. Goalactive: coherenttimestampcandidate andrepeat/matchedcomparison remain. Publicdeploy/defaultenablement/independentmemory notperformed.
