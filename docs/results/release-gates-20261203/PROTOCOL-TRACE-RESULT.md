# Startup protocol trace: pre-ready work separated from test edits

2026-12-03 JST. CI47001734803 succeeded at harnessb6debf87. Artifact protocol-ci-47001734803 contains fixedarchiveidentity/intervention and cold/reloadrawprotocol captures plus realinteraction screenshots. Watch/downloadcollectedexit0. Metadata bounded2000records, no drops/observererrors/pageerrors. Not acceptance timing: injected observer overhead. Local summary tests4PASSround41-trace-tests.log, summaryprotocol-summary.json and pre-ready-summary.json. Do not mix later test-edit traffic into startup diagnosis.

## Observed both visits before ready

- Oneinitialize;two graph requests;two didOpen with exactlyone didClose,documentversion1.
- No didChange or cancelRequest BEFORE ready. 72didChange and67-ishrefreshes inwholecapture occur afterreadyduringmeasurementinputs/restoration,not startup churn.
- First versioneddiagnostics arrivesbeforeexplicitclose/open. Postcloseunversionedemptydiagnosticsignoredbystrictreadinessasintended.
- Coldclose/open20.105/20.153s,semanticphase20.256s, freshversioneddiagnostics38.265s,ready38.599s. Reloadclose/open17.918/17.970s,semantic18.725s,freshdiagnostics36.984s,ready37.291s.
- OrdinarycodeAction+inlayHintsentatsemanticgateopening andresponses~18.26/18.27s(cold),18.50/18.51s(reload)later. FinalinlayHint(probeafterfreshdiagnostics)292/269ms. No pre-readycancelstorm. Additionalfolding/codeLensalsoqueued~15–17s.

## Interpretation boundaries

TwoinlayHintrequestsareobserved, butnotproofthatduplicatedcalculationcost18s: requests may waitbehinddiagnostics orshareSalsaresults. Responseelapsedisqueue+transport+work,notCPU. Close/openandfreshdiagnosticsremainintact;initialversioneddiagnosticbeforereopenisnotnecessarilyvalidfornewgraphgeneration. Do notremovefreshnessgate/reopenfromtimingevidencealone.

Possiblefutureboundedexperiment: defer ordinarysemanticprovidersuntilreadinessprobecompletes whileexplicitprobecontinues, preservingdiagnostics/fullgraph/reopen. Requirescheckinggatelifecycleforcircularwait/cancellationbeforeimplementation. Optimizedcandidateisstillprimary;no defaultchangesmade.

## Build progress

Optimizer46986660946 lowerjobSUCCESS,component/buildinprogress at11:11JST. Lowercheckpointdownloadbash-d740f10b72c54fe0 ongoing; auditmustcompare8restoredseedkeys+freshnextKeyusingcheckpoint-seed-audit.json. Goal30sunmet,sourcecandidateCargoalreadycomplete.
