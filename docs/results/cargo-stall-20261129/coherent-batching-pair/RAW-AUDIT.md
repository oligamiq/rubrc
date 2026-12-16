# Recompute outcome flags from saved raw terminal evidence

2026-12-02 JST parentd8e37cd6; runningCI46880782147 untouchedsource8d384abb. Addedofflineaudit_cargo_capture.mjs, checks4workloadsourceSHAagainstgeneratedtoken/source, re-runsinspectCargoEvidence againstDOMsnapshots/runtimehistory, matchesstoredassertions/markercount/times, recomputescompilelinecounts. Acceptsnullsuccessfulstructuredexitwithoutclaimexit0. ThisusesSAMEevidenceparser, notindependentbehavioraloracle; preventsrelyingonlyonsummaryflags.

Repro: node scripts/ci/audit_cargo_capture.mjs docs/results/cargo-stall-20261129/run-46874643155/evidence/cargo-source-measurements/0-off-cargo/result.json. PASS, outputsrun-46874643155/raw-capture-audit.json. Fouractualcaptures reproducefreshmarker/prompt andtrue,false,true,falsecompilepattern. Testnode--test scripts/ci/audit_cargo_capture_test.mjs PASS raw-capture-audit-tests.log. Mutatedcopies rejectwrongsourceSHA,storedassertion mismatch,removedmarker,insertedcompileonunchangedrun,removedruntimehistory. Originalsnotmodified.

Nextapplytoeachofthe4sessionsinnewpairedresultbeforedescriptivesummary. NewCIstillOFFcorebuild(last11min)/ONqueued,watchbash-039becbdc0464a71active. No duplicatebuild/replay. Releasegap/remainingcorrectnesscaveatsunchanged.
