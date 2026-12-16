# Coherent-clock source candidate: four browser Cargo runs pass

Date: 2026-12-02 JST. CI https://github.com/oligamiq/rubrc/actions/runs/46874643155 completed success in23m5s. Source f42fc1610297d289b0f34347dccf4e3630366842, pinnedWVL77f45543eb976e4e7843e78fcd67bd837acac6bd, explicitrustc-worker-entry-reset,mutable-file-clock; NOTlatesttrailing-dotfix55784e92. Nodeharness and buildworkflow pinned tosameSHA. No publicdeployment/defaultenablement.

## Observed
Chrome150.0.7871.24 UbuntuCI,1280x12000diagnosticviewport,hardwareConcurrency4. Devassemblywithshell debugprompt,512MiBheap,baselineguestlocks/no batching. Completebrowserreport evidence/cargo-source-measurements/result.json; extractedsummary.json. No pageerrors.

| Workload | click-to-observed-result | new compile line | Cargo reported build |
| --- | ---: | --- | ---: |
| Initial | 8407.35ms | yes | 7.92s |
| Unchanged | 742.78ms | no | 0.40s |
| Edited | 3004.40ms | yes | 2.69s |
| Edited unchanged | 1049.42ms | no | 0.50s |

AllfourlatestVFSsourceack=true,freshmarker,returnedprompt,runtimeRunThenIdle,samegeneration. Modelversions74,74,75,75. SuccessfulstructuredexitCodeunavailable(null),notassertedzero. Cumulativecompilelines1,1,2,2; snapshotsretainoldlines, newFinished/Runninglinesoneachrerun. terminal-cache-evidence.json retainsbaseline/final lines andsourceSHA. This supports actual unchanged artifactreuse for bothsourceversions, fixesobservededitor-onlycandidate'sunnecessaryrecompile inthisworkload. Notstrictcausalablationnorstatistics.

PostCargoactualeditor:completion498.17ms,12visiblelabels; diagnostic424.80ms,expectedu32/foundstr, screenshots saved. EarlierLSPframingfailureNOTobservedinthisrun; notprovenuniversallyresolved.

## Release conditions NOT met
Coldpage→completion+diagnostic159409.59ms;reload142369.21ms (>30s). Readyphase149400.16/132330.98ms. No matchedpublishedbaseline orOFF/ONnonregressioncomparison. PriorChrome157localresultnotvalidnumericalbaseline. ThisisfunctionaldiagnosticpassNOTreleaseacceptance.

## Artifact identity pending
CIpreviewartifact15601325842,119260051bytes APIarchive digest0fca0616231721ca66f7f138d44bcefd657c7fa738dce7221eba5e24d664f87b (ZIPdigest,NOTcorehash). Previewdownloadjobbash-aa431254cacd4670stillrunning; mustcollectandverifyactualorderedBrotliparts withscripts/ci/verify_core_transport.mjs. DoNOTinferdecodedcoreSHAfromarchiveAPIhash. CIevidencedownloadfinished. gh run view --log returnedexit0butemptyfull-ci.log (notusablelogevidence); downloadedartifactbuild.log/native.log/tools.log aretheactualretainedlogs. run-state-final.json,artifact-metadata.json retained. No CIwatchrunning(nowcollectedexit0).

Update12:14UTC: previewdownload/extraction completed; actual5Brotliparts102903500bytesdecode469333353bytes SHA9252766ee6ac0c1a928307c3e62228f09a939697deea7caaaf070266fa634bdf matchesmanifestassetname. transport-verification.json containsindependentstreamhash; __cargo_lifecycle_candidate.json exactsource/featuresconfirmed. archive-sha256.txt retainstarhash. Alljobscollected,noactivejobs.

Next reviewremainingclock/namespacecaveats, decidecontrolledmatchedOFF/ONpair usingcoherentcandidate ascommonbase (notpublishedbaseline), preservefinalsourceidentity.30sRAstartupremainsseparatemajorgap. Goalactive, notcomplete.
