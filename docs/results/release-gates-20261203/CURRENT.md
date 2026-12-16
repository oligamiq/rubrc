# Current release-gates investigation

## Current result — owner candidate met the 30 s startup bound; public Cargo comparison complete

2026-12-13 JST. [Final report and reproduction](<LANG-OWNER-FINAL.md>), [independent result](<lang-owner-result.json>). Producer 48978968051 at 789bbe6d, attempt 1; comparison 49019733774 at e96a6d36, attempt 1. Same unmodified archive 4a54eb9b…2856b. Full startup cold/reload 23.816/26.265 s and 20.299/21.846 s with fresh publication evidence in the replay. Public → candidate Cargo medians 4.482→2.557 s initial (−42.95%), 0.942→1.281 s unchanged (+35.90%, slower). Four-run compile pattern true/false/true/false. No deployment. Do not apply these results to other archives. [Old-core diagnostics](<BRIDGE-ROUND67.md>) did not enter this build.

## Earlier handoff — seed independently verified, lower building

Round 65: [Wire trials and seed verification](<SYSROOT-WIRE-ROUND65.md>), d9f6bc21. Old-core bundle trial timed out on enabled reload, separate compiled control failed on reload during VFS compilation before wire use. No comparison or acceptance. No local jobs. [Owner producer 48978968051](https://github.com/oligamiq/rubrc/actions/runs/48978968051) unchanged at 789bbe6d; retrieve next phases and verify prefix. Preserve producer branch. Use separate comparison ref containing e96a6d36 for the original owner candidate. Keep experimental wire off.

## Earlier handoff — seed building, fresh startup and Cargo checks rehearsed

Round 64: [Owner producer 48978968051](https://github.com/oligamiq/rubrc/actions/runs/48978968051) still building seed, 789bbe6d. [Fresh witness rehearsal and commands](<LANG-OWNER-FRESH-ROUND64.md>) on OLD archive only. No local jobs. Preserve this producer ref; use a separate comparison ref containing the refreshed harness after build/identity checks.

## Earlier handoff — private owner-index Wasm producer running

Round 63: [Native gate PASS and experiment record](<LANG-OWNER-NATIVE-RESULT-ROUND63.md>). [Producer 48978968051](https://github.com/oligamiq/rubrc/actions/runs/48978968051) source 789bbe6d, identity succeeded, seed installing pinned tools. No local jobs. Check hosted phases, save artifacts, measure both strict visits and compare exact final archive against public. Browser goal pending.

## Earlier handoff — native lang-item owner index

Round 62: [CI 48977868830](https://github.com/oligamiq/rubrc/actions/runs/48977868830) at e28d92c7 launched after the v2 inlay panic. [Experiment, reference hashes and validation](<LANG-OWNER-ROUND62.md>). Check CI directly; no local watch job. No Wasm build or browser timing for this prototype yet.

## Earlier handoff — lang-item test FileId fixed, v2 CI running

Round60: CI48821475862librarycompilePASS/testcompileE0308,NOtestresult. [RawFileId correction and preservedfailure](<LANG-ITEM-TEST-FIX-ROUND60.md>). Only2testlineschanged;productionpatchunchanged. NewCI48822424198/head79c33bac;onlywatch`bash-72dc881e3dc24cc7`. Awaitcorrectness/fullsysroot/LSP/countcomparison;notbrowserbuildyet. Goal30sunmet.

## Earlier handoff — lang-item persistence correctness CI running

Round57 2026-12-12: CI48821475862/headaba7f9da;onlywatch`bash-c7e1e157d43e4a51`. [Prototype, gates and limits](<LANG-ITEM-PROTOTYPE-ROUND57.md>). Persist2langitemqueries+boundedOptionIDresult, exactsamebinaryfullsysroot/restore/invalidation/realLSPgates. Notdefaultbuild/Rustcompileyet. BaselineAttrFlags22845/langitems17;compareonlyafterPASS. Goal30sunmet;Cargopreviousarchivecomplete.

## Earlier handoff — restored LSP audit passed; narrow lang-item persistence next

Round56 CI48769756425SUCCESS/independentidentities+phasePASS. Stddefmaps0recomputed,inlay9/Vec/freshv3E0308PASS;AttrFlags22845/langitems17executionsafterrestore. [Evidence, caveats, next prototype](<RESTORED-AUDIT-RESULT.md>). Langitemqueriesnotpersisted, scanmanyattributes; boundedresultpersistencecandidateNOTyetimplemented/proven. Noactivejobs/allcollected. Goal30sunmet;defaultdeferOFF;currentarchiveCargoalreadycomplete.

## Earlier handoff — corrected restored request audit v2 running

Round53: firstCI48726324675nativebuild/cachePASS but ancestor generatorrust-project.json shadoweduserCargo=>auditwaittimeout. [Root cause, fix, preservedfailure](<RESTORED-AUDIT-DISCOVERY-FIX-ROUND53.md>). Fixedsiblinggenerator+discoveryguard9testsPASS. NewCI48769756425/head443d5b3c;onlywatch`bash-53a769eefcbd4701`;oldjobscollected. Stillno actualrequestcounts/startupgain;goal30sunmet.

## Earlier handoff — restored native request audit running

Round49: CI48726324675/head8b25328f;onlywatch`bash-5129ed94b8b04a8c`. [Commands, witnesses and limits](<RESTORED-AUDIT-DISPATCH-ROUND49.md>). Samebinaryfullsysrootcache+LSP,postgraphWillExecutecounts;driver3testsPASS,realRust/LSPpending. Notbrowserperformanceacceptance. Goal30sunmet;deferOFF;currentarchiveCargoalreadycompared.

## Earlier handoff — native profile complete, restored-cache query evidence next

Round47: CI48687219393SUCCESS/identitiesPASS/raw+parsedretained. [Result and limitations](<NATIVE-QUERY-RESULT.md>). Uncachednativeinfer436ms includesindex423ms; BOTHinherent+traituseidenticalspanlabel,doNOTattributeinherent-only. Mostlyalreadycachedwork;needactualrestored-cacheWillExecuteevidencebeforebroadenpersistence. Noactivejobs/allcollected. Goal30sunmet;no newproduct/Cargochange.

## Earlier handoff — native named query diagnostic running

Round43 2026-12-11: CI48687219393head0396f484 active;onlywatch`bash-1e025e41ff9b4699`. [Pinned inputs, commands and limitations](<NATIVE-QUERY-DISPATCH-ROUND43.md>). Nativehost/no browsercache;queryselectiononly,notstartupacceptance. DeferredflagOFF/rejected;goal30sunmet;Cargo currentproductcomplete.

## Earlier handoff — deferred ABBA regression, do not promote

Round41 2026-12-11: CI48576677028SUCCESS/independentall8witness+pairidentityPASS;allOVER30. Coldmedian33.21→34.50s(+3.89%),reload32.12→34.49s(+7.38%). [Negative result](<DEFERRED-PAIR-RESULT.md>). FlagstaysOFF;noactivejobs/allcollected. Nextactualcompute/queryinvestigation, not repeatlifecycle/polling. Goalunfinished;previousproductCargo complete onlyforitsarchive.

## Earlier handoff — deferred same-core ABBA active

Round40 2026-12-11: CI48576677028head6e31a67b dedicatedref active;onlywatch`bash-453f1445e3854969`. [Plan and identities](<DEFERRED-PAIR-ROUND40.md>). Cleanfrontendpair samecore/cache/sysroot/transport, deferredoff/on ABBA, actualcold/reloadwitnesses. No deployment/defaultenable. Awaitartifacts;goal30sunmet/newcandidateCargopending.

## Earlier handoff — deferred integration passes, frontend pair next

2026-12-11 round39: explicitdeferredclient+legacy8runtime testsPASS afterbyteframefixturefix. BuildflagVITE_RUBRC_RA_DEFER_INITIAL_DOCUMENT added(defaultOFF;singleinit/sysrootsrequired). Localarchiveed71c26c rehashPASS. [Next clean-checkout frontendpair and caveats](<DEFERRED-ROUND39.md>). Noactivejobs/no newperformance. Preserve unrelatedgeneratedbindings. FullVitebuild/browserABBA stillneeded;startup30sunmet.

## Earlier handoff — protocol done, inspect post-reopen invalidation

Round33: CI47280115101SUCCESS/alljobscollected/noactivejobs. Freshdiagnosticsaftersecondopen~8.45/8.30s;overlappingproviderrequestsnotadditive. Uninstrumentedstartup33.90/34.11s stillOVER30. [Protocol result](<INDEX-PROTOCOL-RESULT.md>). NextinspectdidClose/didOpen necessity/invalidation beforecontrolledalternative;preservefreshreadinessproof. Goalunfinished.

## Earlier handoff — exact protocol trace running

Round32: CI47280115101headbd785d3e queued;onlywatch`bash-63301523ab554ef7`. [Exact candidate protocol plan](<INDEX-PROTOCOL-TRACE-PLAN.md>). Samepayloadoriginalstartuprepeat+isolatedmetadata-onlytrace, no product/readinesschanges. Earlieractivepaths/disassembly/triage recordedINDEX-ACTIVE-PATHS/INDEX-ACTIVE-DISASSEMBLY/INDEX-OPTIMIZATION-TRIAGE. Startup30sunmet;Cargo complete forcurrentcandidate.

## Earlier handoff — exact profile complete; repeated startup still over30s

Round28: CI47273720686SUCCESS. Uninstrumentedcold35.31s/reload34.80s vs prior45.07/42.40 on SAMEpayload, variationnotcodegain. Profileerrors[]; dominant sampled waits263/317/541/654/1224 containatomicwait; not CPUhotspinproof. Analyzeactiveworker8next. [Result](<INDEX-PROFILE-RESULT.md>). Noactivejobs/allcollected;goalunfinished.

## Earlier handoff — exact candidate profiling active

Recoveryround26: CI47273720686head082c4203 profiles exactarchive47177831619 (no payloadchange). Separate uninstrumentedstartuprepeat + instrumentedsemanticCPUprofile. Onlywatch`bash-b2f8242dc3354040`. [Plan](<INDEX-SEMANTIC-PROFILE-PLAN.md>). Cargo complete for samecandidate;startup30s stillunmet45.07/42.40s.

## Earlier handoff — Cargo complete, startup still over30s

2026-12-04 14:22JST: CI47271816806SUCCESS and independentABBA/fourrunauditPASS. InitialCargo47.02%faster;unchanged18.08%slower (two visits/descriptive). [Comparison result](<INDEX-CARGO-COMPARISON-RESULT.md>). Samecandidate startup45.07/42.40s FAIL30s. Noactivejobs;allwatch/downloadscollected. Nextprofileactualremainingsemanticwarming/activation;anychangedcandidate needsfreshCargo. Goalunfinished.

## Earlier handoff — final bytes verified; Cargo comparison running

2026-12-04 14:11JST:12optimizeroutputbytes/234previewfiles/coretransport/metadata/startuphashbindingPASS. Candidate47177831619attempt2 startup45.07/42.40sOVERBUDGET. NewpublicCargoCI47271816806head a7013c37 active;onlywatch`bash-3a37da5586994d05`. [Verification and dispatch](<INDEX-CARGO-DISPATCH-VERIFIED.md>). All downloadscollected;goalunfinished.

## Earlier handoff — attempt2 build success, startup OVER BUDGET

2026-12-04 14:00JST: run47177831619 attempt2 SUCCESS; actual cold45.07s/reload42.40s, strict witnesses valid, 30sFAIL. Finishtrace/patch/producer auditsPASS; final output-byte verification pending download `bash-1c934f390777434a` (finishcache then preview). Watcher collectedexit0. [Result and next actions](<ATTEMPT2-STARTUP-RESULT.md>). No newCargo dispatched yet; do not duplicate downloads. Goal unfinished.

## Earlier handoff — final retry attempt2, 2026-12-04 10:48 JST

Failed-only retry dispatched once, same run47177831619/source571125a3. Finish job144751482113 active; no seed/lower/component rebuild active. Resource settings inspected, root cause still unproven. Only watcher `bash-c3e3afb601634ae5`. [Retry evidence](<FINISH-RETRY-ATTEMPT2.md>) and [dispatch audit](<finish-retry-attempt2-audit.json>). First failure retained. No performance results; goal unfinished.

## Earlier handoff — final runner lost, 2026-12-04 09:27 JST

Run47177831619 FAILED finish: GitHub annotation reports hosted runner communication loss, root cause unproven. No final artifacts; job logs HTTP404. Watcher collected exit1; no known active jobs. Verified seed/lower/component retained. [Failure evidence and recovery](<FINISH-RUNNER-LOSS-47177831619.md>). Goal unmet, no retry dispatched; inspect resources then consider failed-job-only retry at same source/checkpoint. Automatic rounds reached cap.

## Earlier handoff — Round256

2026-12-04 08:47JST: finish/build still in progress, no final preview/startup results. Configured automatic-round cap reached; objective NOT complete/blocked. Existing watcher `bash-0519e71a75314f02` remains running. [Round256](<ROUND256.md>) preserves status and next actions; [completion procedure](<DETERMINISTIC-CANDIDATE-NEXT-STEPS.md>). Do not repeat prior work or dispatch a duplicate build.

## Verified checkpoints — Round250

2026-12-04 08:45JST: run47177831619 lower and component SUCCESS; independently rehashed all9/10optimizeroutputs, exactcontinuity and bothpatches PASS. Finish running (08:24 remote snapshot). [Round250](<ROUND250.md>), [lower independent audit](<deterministic-lower-47177831619/independent-checkpoint-audit.json>), [component independent audit](<deterministic-component-47177831619/independent-checkpoint-audit.json>). Finish fresh11thkey must equal `0ec8f53276f65a9670ed30f2920936940af1d3d9fabd7c71e4a7a694da71410c`. Onlywatch `bash-0519e71a75314f02`; all downloads/audits collected. Startup/Cargo pending, goal unmet.

## Earlier handoff — Round165

- Candidate run `47177831619`, source `571125a3b4e32d815b134424a4ac7435ac9b6386`; latest remote observation 2026-12-04 05:16 JST: lower/build running, no failure, only seed artifacts published. This is a timestamped observation, not a claim about subsequent progress.
- Seed output bytes and both patches independently verified in [seed audit](<deterministic-seed-47177831619/independent-checkpoint-audit.json>). Fresh lower continuation must match `6517e9354241e544018bd0a6dfa9b855f42c142efff2ab5bac3eee595bab124f`.
- Managed watcher `bash-0519e71a75314f02` remains relevant. Do not repeat identical wait calls or dispatch a duplicate build. No new browser timings.
- Latest harness commit `ebb721dd`: final continuity CLI can optionally rehash every downloaded optimizer cache output; integration tests cover valid, trace-only, and corrupt cases. See [Round160](<ROUND160.md>) and [Round161](<ROUND161.md>).
- Follow [completion procedure](<DETERMINISTIC-CANDIDATE-NEXT-STEPS.md>). For final independent audit, supply FINISH_CACHE as fifth argument to `audit_finish_continuation.mjs` and require `outputBytesVerified: true`. Cargo comparison must use a different branch from the active build to avoid concurrency cancellation.
- Goal remains unfinished: old startup 42.81/41.60s exceeds 30s; old Cargo initial 40.2% improvement and unchanged 13.3% regression do not transfer to new candidate. Need new actual cold/reload readiness and same-archive public ABBA plus candidate four-run.

## Earlier checkpoints

LATEST ROUND138:component->finish exacttracecontinuitygateaddedtofutureCargo harness/4testsPASS;activecandidateunchanged. 47177831619lastseedPASS/loweractive;onlywatchbash-0519e71a75314f02. ROUND137/138.md;goal30sunmet.

LATEST ROUND136:47177831619seedSUCCESS/independent8outputbytes+bothpatchauditsPASS;lowerACTIVE. Nextkey6517e935...124f mustmatchfresh9th;notyetcontinuityproof. deterministic-seed-47177831619;onlywatchbash-0519e71a75314f02. ROUND136.md;goal30sunmet.

LATEST ROUND133:preservedRound130handoff/Round131actualfailedcontinuationreplayPASS;no new performance. Candidate47177831619head571125a3last04:48seedactive/noartifacts;onlywatchbash-0519e71a75314f02. ROUND133.md;goal30sunmet.

LATEST ROUND129:OldCargo47069515441reauditPASS(40.19%initialfaster/13.27%unchangedslower;4runPASS). NOTnewcandidateperformance. Onlywatchbash-0519e71a75314f02for47177831619;no repeatedwaitcall. ROUND129.md. Goal30sunmet.

LATEST ROUND122:STOPrepeatedidenticalwaitcalls(userflagged). Managedwatchbash-0519e71a75314f02stillactive47177831619;waitnotification. Priorseedoptimizers39.69min/lower91.50minexcludingcompile =>50minnotalonehangproof. ROUND122.md. Goal30sunmet.

LATEST ROUND111:startupoverlayfalseexplicitgateadded9testsPASS/existingwitnessvalidstilloverbudget. Build47177831619unchangedonlywatchbash-0519e71a75314f02(lastseedactive). ROUND111.md;goal30sunmet.

LATEST ROUND107:47177831619seedactualbuildinprogress/artifactsAPIempty. Onlywatchbash-0519e71a75314f02;nextcollectseedartifactwhenavailable. No newtimings/duplicatebuild. ROUND107.md;goal30sunmet.

LATEST ROUND106:47177831619seedfinishedCLI/currentSDKcleanupbeforeoptimizerbudget;onlywatchbash-0519e71a75314f02. No code changes/duplicatebuild/newtimings. ROUND106.md. Goal30sunmet.

LATEST ROUND105:Wasm47177831619seedCLIactiveonlywatchbash-0519e71a75314f02. Consolidated8auditsuites20PASS0fail(noauditlogicchange/newtiming). ROUND105.mdacceptancechecklist. Goal30sunmet.

LATEST ROUND104:Wasm47177831619seedsetupactiveonlywatchbash-0519e71a75314f02. Newphaseintervaldeltaauditor2testsPASS(existingevidenceonly;no newtiming). ROUND104.md;goal30sunmet.

LATEST ROUND103:WVL47176783154SUCCESS19/exactpatchSHAaudit. Fresh4phasecandidate47177831619head571125a3ACTIVEonlywatchbash-0519e71a75314f02;minimalWVLsort+verifiedanalyzerpatch/defaultoff. Startup/Cargoarchivebinding8testsPASS. ROUND103.md;goal30sunmet.

LATEST ROUND102:WVLgate47176783154stillactiveonlywatchbash-7373793531614e6b. OptincandidateexactWVLpatchbase/SHA/continuityprepared040a205a/2testsPASS(noWasmrelaunchyet). ROUND102.md;goal30sunmet.

LATEST ROUND101:minimalWVL74998ca2sort+32repeat/remaptestONLYexported(no dirtybatching). Isolatedgate47176783154head3dc2d964ACTIVEonlywatchbash-7373793531614e6b. Productpin77f45543unchanged/noWasmrelaunchyet. ROUND101.md;goal30sunmet.

LATEST ROUND100:Wasm47138281780FAILlowercontinuity9thinputSHAchanged(prefix8match/toolsargsidentical). Reproducedstrictassert;round100-continuity-failure.json. SuspectknownunfixedWVLPostCombineorderon77f45543;inspectminimal74998ca2sortwithoutbatchingexperiments. NOactivejobs/nopreview/30sunmet. ROUND100.md.

LATEST ROUND99:Wasm47138281780seedCLIbuildingonlywatchbash-9785a1809c0e4180. Cargo producername+runID+nativepatchbindingpreparedmain d4c0a6d9/4testsPASS;NOTdispatcheduntilfinish/artifact. ROUND99.md;goal30sunmet.

LATEST ROUND98:nativeclean47135945627SUCCESS5tests/generation/audit exactpatch08d36d83...067e. LAUNCHEDWasm47138281780headfeda53d9branchperf/impl-index-startup-candidate-20261204ACTIVEonlywatchbash-9785a1809c0e4180. Fourphases+startup;patchidentitycontinuitygated/defaultoff. ROUND98.md. Goal30sunmet/newCargorequiredafterpayloadchange.

LATEST ROUND97:native47135945627activeonlywatchbash-6bfcb30186b54480. Addedoptinimpl-index-startup-candidate4phasepatchroutecommit471615f0(defaultFALSE)staticPASSNOTDISPATCHEDawaitnativecleanpatchpass. ROUND97.md. Goal30sunmet.

LATEST ROUND96:47134370652SUCCESS20cratesMEDIUMrevisionindexEqual/recompute0audit/envelope88.28MB. Production-shapedblockawarepatchupdatedUNWIRED;cleanworktreenativegate47135945627head864f6d35ACTIVEonlywatchbash-6bfcb30186b54480. ROUND96.md;goal30sunmet.

LATEST ROUND95:blockcreator47133083146SUCCESS12+auditUNCHANGEDnestedrevertPASS. Fullsysrootcorrectness+MEDIUM(noABBA)47134370652head9d186553ACTIVEonlywatchbash-7ccbc0ace06e46c8. ROUND95.md. Candidateunwired/30sunmet.

LATEST ROUND94:matchedNOcache47131809324SUCCESS7/rawtraitrevertTRUE. block_def_mapcreatorNOTpersistunlikecrate;isolatedpersist+restoreblockinitfixCI47133083146head5be77babACTIVEonlywatchbash-986c1d9f070a4612. Originalstrictnestedrevertunchanged. ROUND94.md;goal30sunmet.

LATEST ROUND93:matchedexactbothimplsource/MEDIUM/warmorderNOcachecontrol47131809324headbfe34639ACTIVEonlywatchbash-7d7750ba099d4bf2. ExactsourcefixturecheckPASS;traitArcidentityonlyincontrol. ROUND93.md. Goal30sunmet.

LATEST ROUND92-CONTROL-RESULT:47130620699SUCCESS6testsNOcachetraitonlyraw_revert_equal=TRUE. NotgenericnormalIDchurn;needmatchedbothimpl+MEDIUMcontrolvsrestoredfixturebeforecachebugclaim. NOactivejobs. Goal30sunmet.

LATEST ROUND92:NOcache/noindexpersistcontrol47130620699head6256e7c5ACTIVEonlywatchbash-1a206093f1f64e8b. Deletes/recreatesnestedtraitimplrecordsrawidentitybooleanwithoutprejudging. OriginalpersistedrevertFAILunchanged. ROUND92.md;goal30sunmet.

LATEST ROUND91-NESTED-RESULT:47129083050FAILrevertbothrawindexesunequal;priorrestoreMEDIUMstrictEqual/recompute0/removalPASS. NeedNOserializationdelete/revertcontrol+semanticoracle;maylegitnewmoduleIDsnotcachebug. NOactivejobs. ROUND91-NESTED-RESULT.md;goal30sunmet.

LATEST LATE ROUND91:fullancestry47128447350FAILrawgatebutcore4387listsancestryDIFF0including28rawIDdiff;notfullphysicalcanonicalproof. ONLYACTIVE nested47129083050watchbash-2113f6bdce7c447f. ROUND91.md. Goal30sunmet.

LATEST ROUND91:twoindependentCIactive:fullancestry47128447350watchbash-4868dba104204fb2;NEWnestedconstrevision/removal/reverttest47129083050head2c687ffa(separatebranch)watchbash-2113f6bdce7c447f. Strictbothindexequality+0executions;no fullbuildduplicate. ROUND91.md;goal30sunmet.

LATEST ROUND90:alllistorderedAST+moduleancestrydiagnosticCI47128447350headc74fd052ACTIVEonlywatchbash-4868dba104204fb2. Standalone2PASSincludesrawequalIDchangedscopedetection;stillnotfullcanonicalsemanticproof/strictgateunchanged. ROUND90.md;goal30sunmet.

LATEST ROUND89-LOCATION-RESULT:47126912846FAILstrictcore28ItemLocdifferences;3examplesSAMEimplAST/MacroCallIDbutdifferentModuleIdLtID. Needmodule/blockancestrycanonicalcomparison/minimalunnamedconstfixture;NOTsemanticequalityproof. NOactivejobs. Goal30sunmet.

LATEST ROUND89:47126912846stillactiveonlywatchbash-efd36aed30cc4ff2. OwnDBlocationdiagnostic3standalonetestsPASS;explicitraw-equalIDsnotcheckedlimitation=>notgenericsemanticcomparator. ROUND89.md. Goal30sunmet.

LATEST ROUND88:47125703345FAILcore28implcontentbuckets(otherkeys/blanket/derive/orderdifferences0). OwnDBItemLocdiagnostic47126912846head6e4e2fc1ACTIVEonlywatchbash-efd36aed30cc4ff2;strictgateunchanged. ROUND88.md. Goal30sunmet.

LATEST ROUND87:diagnosticdifferenceclassifier2nativeunitPASS;stricttraitindexequalityunchanged. CI47125703345head067781d6ACTIVEonlywatchbash-4a52c5c14bb14771. Logsfirstmismatchcrate/key/content/ordercounts. ROUND87.md;goal30sunmet.

LATEST LATE ROUND86:47123936211FAILfirstbaselinecomparisontraitindexdiffers(no timingrecord). Rawrestore-comparison-47123936211. Needstableidentity/contentvsnewinternedIDallocationdiagnosis;DO NOT waiveequality. Production-shapedpatchUNWIRED. NOactivejobs. Goal30sunmet.

LATEST ROUND86:ABBA47123936211activeonlywatchbash-bb8483f5e2624e16. Newstrictrestorecomparisonauditor2PASS. Production-shapedprepare_impl_index_candidate.pyUNWIRED/notcompiletested/sourceprep4hashesPASS(noProbeexports/diagnostics). ROUND86.md. Goal30sunmet.

LATEST ROUND85:fullsysroot47122157083SUCCESSaudit20cratesbothindexEqual/recompute0,payload86.99MB/decode7.13s(nativeunoptimizednotbrowser). Sameexe/inputABBArestorecomparisonCI47123936211heade82d6d5aACTIVEonlywatchbash-bb8483f5e2624e16. ROUND85.md. Goal30sunmet/CargoComplete.

LATEST ROUND84:fullsysroot47122157083stillactiveonlywatchbash-2e585912854d415b. Addedstrictaudit_impl_index_sysroot.mjs2testsPASS/wiredfutureworkflowmainb73daa77(noactive-refpush). ProducerSHAonlynotindependentbyteshash;nativehosttimingnotbrowser. ROUND84.md. Goal30sunmet.

LATEST ROUND83:expandedcodec47121005230SUCCESS9tests+audit34wirecases/bothreuse+editPASS. NativefullhostsysrootCI47122157083head9fad1c78ACTIVEonlywatchbash-2e585912854d415b. Requiresallcrateindexequality/noexecutions;nativecacheNOTbrowser. ROUND83.md;goal30sunmet.

LATEST ROUND82:47119980739FAILcompileKey::Errorambiguity;fixedexpliciterrorreturn. Added34realMessagePackscalarroundtrips/uniqueencodings/invalidwire. CI47121005230head806c5446ACTIVEonlywatchbash-f154ccf7e30c4a29. ROUND82.md;expandedcodecnotpassed/30sunmet.

LATEST ROUND81:dualADT47118636938SUCCESS8tests+auditbothindexes0/events+editrevertPASS1394bytes. Expandedsharedkeycodecprimitive/definitionIDsCI47119980739headc66f351eACTIVEonlywatchbash-c67c31c453c6449b. Actualclosure/coroutineunsupportedFAIL;no realstdlib/browsergainyet. ROUND81.md/goal30sunmet.

LATEST ROUND80:47115670285SUCCESS6tests+independentaudit/inherentMEDIUMrevision/addimpl/revertPASS. DualADTindexprototype+traitinvalidation+negativeprimitivegateCI47118636938head45eda59eACTIVEonlywatchbash-f65eee49f6b14c69. Newdualmarker(oldauditorinapplicable). ROUND80.md. Goal30sunmet.

LATEST ROUND79:47089074964compileerrorfixed;47089684290runtimeFAILMEDIUMrevisionmissingcrate_local_def_mapviewcaster. Prototypeinitialize_cache_queriesnowdefmapallrestoredcrates(strictno-recomputeoldtestsretained). CI47115670285heada8359152ACTIVEonlywatchbash-22112426eaf94ed8. ROUND79.md/auditor2PASS. Invalidationnotpassed/goal30sunmet.

LATEST ROUND78:47088428291PASS5+5/re-auditPASS:inherentrestore0/trait17/indexequal/second0/snapshot1318. Notbrowsergain. Revision/add-impl/revertinvalidationCI47089074964head515ebf17ACTIVEonlywatchbash-04659987d50b4234. ROUND78.md. ADT-only/notprod/goal30sunmet.

LATEST ROUND77: ADT-onlyInherentImpls::for_cratepersistfeasibility(unsupportedkeysFAIL/notprod)CI47088428291head6ef4df69ACTIVEonlywatchbash-4143479754ab49ac. Baselinefirstthenvariant5tests;requireinherentrestore0/traitrecompute/resultsEqual/second0. LocalpreparePASS. ROUND77.md. Goal30sunmet.

LATEST LATE ROUND76: V547086467698SUCCESS5testsPASS/download+independentauditPASS;warmedindexesrestorefirstInherent12/Trait9executions,resultsEqual/second0,snapshot1250bytes. ConfirmsminifixturepersistenceboundaryNOTbrowsercost. Rawimpl-index-probe-47086467698/audited-summary.json. NOactivejobs. Goal30sunmet.

LATEST ROUND76: v447085045317FAILsameTLS/4existingPASS;Salsaattachisnotnextsolverattach. Correcthir::attach_db+allow_changeverifiedsource+backtrace. V5CI47086467698head4cc5ceafACTIVEonlywatchbash-bd837e61ad3843ab. Auditor2PASSrejectmixedfailure. ROUND76.md. No cacheboundaryresult/30sunmet.

LATEST probev3 47084363481compiled/existing4PASS butnewprobePANICnextsolverdbnotattached;rawdownloaded. Fixedsalsa::attachwarm/restoredscope,assertbooleanavoidscrossDBDebug;rustfmtPASS. V4CI47085045317headeef69221ACTIVEonlywatchbash-d38453362dd74433. No cacheboundaryresultyet. Goal30sunmet.

LATEST ROUND75: probe47083735141compilefailedhir_tydependency/Cowstr;fixedtest-onlyhirfacade+into_owned/separateeventlists. CI47084363481heada7fe2015ACTIVEonlywatchbash-298f095d54864512. Strictprobeauditor2testsPASS. ROUND75.md;no measuredruntimegain/goal30sunmet.

LATEST ROUND74: diagnostic-onlywarm/serialize/restoreimplindexprobe47083735141head20ee03ccACTIVEonlywatchbash-8fee00b8b0f34f52;first47083396893checkoutfailedtest_reposubmoduleurl/fixedmanualcheckout. Noanalyzerproductionedits. NarrowimplpersistrequiresSimplifiedType/SolverDefIdserializationaudit. ROUND74.md. Goal30sunmet/CargoComplete.

LATEST ROUND73: exactanalyzersiblingHEAD07e8d30confirmedreadonly;cachegeneratorwarmscrate_def_map/prefillfalse,hir-defpersistvsHirDatabasewithoutpersist. CachepresenceNOTinferencewarmproof;potentialtypequerycachepathneedsID/roundtripaudit. ROUND73.md. Gate47079631367SUCCESSrawcollected:off/onrelocation32moves/sentinel+pool+atomicresetPASS,native/boundary/resetdata/EHPASS. NOactivejobs. Pinunchanged/Goal30sunmet.

LATEST ROUND72: blockactual47078047881SUCCESS4358625acquires(-2.68%)repeatSHA/validatorPASS,notruntimegain. Physicalrelocation/resetCI47079631367head61541240NEWrefperf/block-relocation-gate-20261203ACTIVEonlywatchbash-103730af2a0a4839. ROUND72.md. No pin/default/fullproductbuild;goal30sunmet/CargoComplete.

LATEST ROUND71: executedblockbranchpathswithtestlockcounter32Wasmrunsbalanced,15integrationPASS;singlethreadnotphysicalrelocationproof. block-entry-path-tested.patch/ROUND71.md. Actualinput47078047881activeonlywatchbash-0a69d6efcaca4a37. No productionchange,goal30sunmet.

LATEST ROUND70: limitedBlockentrybridgeprototype(+originalglobals)87lib/14integrationPASSinclfullpipelineDeno5values;allEnd/branch/loop/if/callbarriers+64boundretained. ActualinputCI47078047881head7c6177d2ACTIVEonlywatchbash-0a69d6efcaca4a37. ROUND70.md. No pin/defaultchange/goal30sunmet.

LATEST census47075880939SUCCESS/download+independentauditPASS;outputSHAunchangedd75e05...,barrierscontrol64.90%/calls30.59%/globals2.09%/budget64only0.71%. BATCHING-BARRIER-RESULT.md. NOactivejobs(allcollected). Nextscopedcontrolflow-awarebatchingnotblindallowlist;30sunmet/CargoComplete.

LATEST ROUND69: lockleaf541weightdistributed102callers;largest1983700.483s/5.193slockweight;callerbodybranch/atomicboundariesconfirmed. optimized-lock-callers.json+newtestedaggregator. Census47075880939activeonlywatchbash-b9b87e2a962a4074. ROUND69.md;no newcandidate/goal30sunmet.

LATEST ROUND68: globalbatch47074178213SUCCESSactualacquires4478605→4456172(-0.5009%),repeatSHA+validatorPASS,notruntimegain/deferproductbuild. Read-onlybarriercensus47075880939head8c6e1cfbACTIVEonlywatchbash-b9b87e2a962a4074. ROUND68.md. Goal30sunmet/CargoComplete.

LATEST ROUND67: expandedglobalbatchfixtureMultiMemoryLowering→SharedGlobal→validator→Deno13testsPASS,originalglobalretained/relocationhelpermapped. ConcurrentphysicalrelocationglobalfixturePREPAREDnotexecuted;expandedpatchsaved. ROUND67.md. ActualinputCI47074178213activeonlywatchbash-65935a2ec7b94527. Pinunchanged/goal30sunmet.

LATEST ROUND66: actualinputbaselinevsoriginal-globalbatchCI47074178213head32938428ACTIVEonlywatchbash-65935a2ec7b94527,newisolatedrefperf/original-global-batching-20261203. Replays2xeach/fullpipelinevalidator/hashrepeat+staticcounteraudit;notruntimegain. ROUND66.md. Pin/defaultunchanged;30sunmet/currentCargoComplete.

LATEST ROUND65: isolatedoriginal-globalbatchingexperimentallowsnativeget/setindex<origcount,keepsrelocationglobals/calls/grow/otherbarriers+64bound. 87lib+13integrationPASSincludingrealDenoglobalbridgingexecution. Patchoriginal-global-batching-experiment.patchbase74998ca2inLOCALisolatedcopyonly,pin/protectedworktreeunchanged. Needactualinputbaseline/variantelisioncounts/fullsharedglobal+concurrencygatebeforepromotion. ROUND65.md. NOactivejobs. Goal30sunmet/Cargocurrentcandidatecomplete.

LATEST ROUND64: optimizedprofile47070404325SUCCESScollected/NOactivejobs. Fixedwitnessactualcold42.81/reload41.60s,bothstdcompletion/typeerrorpresent,gateOVER-BUDGET. CPUprofilesemantic21.97sworker7func54123.5%sampleweight;exactcoredisassemblyreadlockconfirmed;NOTCPU/removabletime. optimized-lock-profile-evidence.json/optimized-hot-functions.wat/ROUND64.md. CargoalreadycompleteROUND63. Needtargetverifiedlock/batchingcostsafely,nextcandidatewillneednewCargo. Goal30sunmet.

LATEST ROUND63: finalCargo47069515441SUCCESS,re-auditedABBA+candidate4runPASS;initialmedian6.70→4.01s(-40.2%),unchanged1.21→1.37s(+13.3%). FINAL-OPTIMIZED-CARGO-COMPARISON.md. Cargo partcompleteforcurrentcandidate. Goal30sunmet. Optimizedstartuprecapture+semanticCPUprofileCI47070404325headb8153854 NEWrefperf/optimized-semantic-profile-20261203 ACTIVEonlywatchbash-ed99d9aa6c3742d3. Oldjobscollected. ROUND63.md supersedesolderfailurestatuses.

LATEST ROUND59: optimized46986660946finished/preview234files+producerSHA+decompressedcoreSHA verified. Actualcold42.05/reload41.05s (coldmissingdiagnosticwitnessrejected; atomiccapturefixmocktested). Cargo47057405549failedBEFOREmeasurementclipboardwenttoxterm;publicDOMfocus+activeElementcheckfixdf353a47/testsPASS. FreshCargo47066575073activeONLYwatchbash-11aef30158594ddf. Olddownload/watchescollected. ROUND59.md supersedesolderrunningoptimizerstatuses. Needactualsemanticphaseoptimization(~21s)andnewfixedharnessstartupcapture;goalNOTcomplete. Do notdispatchsame diagnosticrefwhileCargoactive.

2026-12-03 JST. Active goal30s actual completion/diagnostics + matched published Cargo comparison. Not achieved. Branch perf/memory-lock-batching HEAD9b27567d; new work not yet committed.

Public baseline https://rubrc.pages.dev/; no __rubrcLspTest or global monaco. Read-only discovery+response headers saved. Public entry SHA8f5abd14585292f82605c918f518d2cd06897827b6d23b1cd9b186452744bbde. Full assets/source provenance not fixed yet. Metadata endpoint is HTML fallback. GitHub Pages not correct public baseline.

Local Chrome150 installed via Puppeteer CLI. Public UI probe reached shell prompt in27380ms but then failed on invalid Puppeteer Control+A key syntax (NOT app failure); fixed to down(Control)/press(KeyA)/up(Control), similarly End/Space. Corrected probe jobbash-da70d7578e384bb6 collected exit1: prompt25552ms then keyboard.insertText unavailable. Changed to Puppeteer sendCharacter; next run required in freshoutput. No activejobs. Previous failed public-ui-probe/result.json preserved.

New page/src/measurement_trace_policy.ts separates high-volume tracing from test API using explicit VITE_RUBRC_MEASUREMENT_TRACE=0 only. Defaults preserve original test-mode tracing; no public default change. Wired inst.ts host-call tracer and util_cmd.ts memory polling/trace pump. Node24 tests scripts/ci/measurement_trace_policy_test.mjs PASS (trace-policy-tests.log). Not yet built/browser-measured, no speed claim. Allotherjobscollected.

Latest: corrected public-ui-probe-sendchar completed; prompt40014ms,completion60s timeout+Loading screenshot (not acceptance). PublicactualBrotli3parts downloadedtarget/release-gates-20261203/public/assets verifieddecodedSHA17e8b0d6e94d414d77cb713f8e6a788279961a3cc05f1b67b33ebd628adc3c62,384235902bytes; PUBLIC-CORE-AND-UI.md+public-core-verified.json. Alljobscollected. Next: snapshot remaining publicJS/sysroot; measureCargo independentlyofbroken/pendingpublicLSP. Prepare frontend-only candidate experiment using retained ON core8fac4d3c... and matching cache from target/coherent-batching-46880782147/pair/on, explicit traceoff and single-init (measure separately ideally). Use disposable checkout to avoid unrelated dirty generatedbindings/worker.ts/lsp wasm. Bun/deno unavailable locally, Node+puppeteer available; existing CI frontend pair helper rebuilds with bun and must not overwrite dirty main workspace. Existing prepare_frontend_pair assumes oldcore but regeneratesBrotli fornewcore; do not accidentally change underlyingWasm. Need ordinaryviewport/UIbasedcommonbenchmark forpublic, not privateAPI-onlyacceptance.

Latest round7: publicCargoUIprobe bash-a7c44823f3c34eeb ACTIVE; outputpublic-cargo-probe/result.json; no duplicate. Isolated worktree .worktrees/release-startup-20261203 HEAD9b27567d created. LocalViteavailable, but matching generatedadapterABI must be restored/proven before source frontendbuild (dirty/committed trampoline0/1 differ). FRONTEND-EXPERIMENT-NOTES.md. Allotherjobscollected.

Round8: publicCargo probe completed but source syntaxerror/nooutput; nottiming evidence. Replaced multiline keyboard.sendCharacter with CDPInput.insertText; nextretry+verifyeditor required. Single-init bundlecopy diagnostic nowRUNNINGbash-cf39f5ed58fa423c outputsingle-init-diagnostic,originalpreviewuntouched; sourcebuildstillneeded. ROUND8.mddetails. Need sequentialsamehostoriginalONcontrol afterfinish. Onlythisjobactive.

Round9: single-initdiagnosticDONEcold112.7s/reload94.3s actualeditorPASS,not30s. SamehostoriginalONcontrolRUNNINGbash-7a56a6e6665c4703 outputsingle-init-control;onlyactivejob. Correction: sendCharacter==CDPinsertText,previousreplacementNOTfix. Newpublicclipboardpaste/copyexactsourcevalidation helper+3testsPASS; publicCargoretrypendingcontrolfinish. ROUND9.md. Newworkuncommitted, needscopedcommit.

Round11: originalONcontrolDONE107.6/98.2s vs single-init112.7/94.3s;activation14s→9sbutnot30s/fullspeedclaim(single-init-comparison.json). Sysroot36–39sdominant,existingvfs-shell sysroot-read-coalescing64KiBnotenabledincandidate. Trace-offdiagnosticRUNNINGbash-f15b6f05f17e40ee outputtrace-off-diagnostic;onlyactivejob. ROUND11.md. Next publicCargo clipboardprobe afterfinish.

Round12: shellnativecoalescingtestPASS. Sourcecombinedprivateworkflowcommitted/pushed5d5bbcdf andghdispatchrelease-startup-candidateexit0; immediatelyqueriedrunlistreturnedOLD46903989541,NOTnewrun! Mustresolvebyhead5d5bbcdfwithoutredispatch. publicclipboardprobe failedwritepermissionbeforeCargo; addclipboard-sanitized-write;retryRUNNINGbash-48cda809d5784339 outputpublic-cargo-clipboard-permissions. Onlyactivebashjob. trace-offDONE115.6/84.0s not30s. ROUND12.md.

Round13 actualCI46938130534at5d5bbcdf inprogress watchbash-f742ad3c23e34569active. PublicclipboardprobeSUCCESS15.0/2.4s(firstincludestargetload),notcomparison. Common4runUIharnessrunningbash-6a27a3dc6af74b1e outputpublic-common-ui-first;needsindependentaudit+matchedpair. ROUND13.md. Twoactivejobs.

Round14 CI46938130534SUCCESSactualstartup45.5/45.3s,not30s;semantic24sdominant. Downloadedsource-run-46938130534 andtargetsource-candidate-46938130534. Public4runeditedSTALEOUTPUTfailure(clipboardmatched),initial6.98s/unchanged1.43s; PUBLIC-EDIT-FAILURE.md. Public83assetslocalfixedsnapshotverified. CandidatecommonUIRUNNINGbash-6a6fdfb93dd946cb outputcandidate-common-ui-first;onlyjob. ROUND14.mddetails. NeedmatchedlocalABBA+semanticprofiling/sourceopt.

Round15 committed44c63ee9+dispatchprivateO3optimizedtrueexit0; resolveNEWCIbyheadwithoutredispatch. Candidatecommon-firstfailedtargetsetupbeforeCargo(nocargodata),fixedcommonbarrierecho; retryACTIVEbash-ff8fcafc1e9141a3 outputcandidate-common-ui-barrier. Onlyactivebashjob. ROUND15.md. Mainobjectiveunmet45.5sdev;prodO3testpending.

Round16 activeCI46971902300head44c63ee9watchbash-639ca21e3a0944a4. Candidatebarrierfalse timeoutviewportmarkerrollover(unchangedactuallyran); commonprintf80newlines+uniqueackbeforetimingadded. Retrybash-95b094c3fb024420 outputcandidate-common-ui-flush ACTIVE. Only2jobs. PublicprefixauditedPASSbutfull4runFAILexcludededit. Stagedrawresults notcommitted. ROUND16.md.

Round17 candidate4UIrunPASSaudit6.66/.97/1.38/.69s afterclearbuiltinfixedprintfunsupported. SerialpublishedsnapshotvsdevcandidateABBAACTIVEbash-619e4d40e7844db9 outputpublished-candidate-abba-dev. OptimizedCIwatchbash-639ca21e3a0944a4stillactive. Harness+rawprevresultscommitted2178ba22. ROUND17.md. 2activejobs noothers;not30s.

Round18 ALLJOBSCOLLECTEDnoneactive. ABBAauditedPASSpublicvsdevcandidateinitial7.56vs4.28sunchanged1.88vs.58s; PUBLISHED-CARGO-COMPARISON.md/fullrawpublished-candidate-abba-dev. O3CI46971902300FAILEDexit143runner shutdown~60minwithinWVLpostloweringoptimizer,beforefinalcore; noartifacts, fulloptimized-job.loglines5204+. ROUND18.md. Needcheckpointpipelinebeforeretry. Goal30sstillunmet45s.

Round19 checkpointoptimizedpipelinecommitted/pushed60c42aed; dispatchstartup-checkpoint-buildexit0 NEWCIIDunresolved(querybyheadnoredispatch). Existingseed8/lower1/component1/finish cacheproofpipeline+startupflags;testsPASS. RawABBAandcandidate4auditcommitted. Noactivebashjobs. ROUND19.md. Needresolvewatch/proofs,goal30snotdone.

Round20 checkpoint46986009501failedcheckoutlegacytest_repogitlink,nobuildstarted. FixedmanualSHAcheckoutcommittedddd0be33;newCI46986660946inprogresswatchbash-3779f68ed4704256. SemanticCPUprofilelocalACTIVEbash-4a16332ee44a4a93 outputsemantic-cpu-profile. Twoactivejobs. ROUND20.md. Goal30sunmet;CargoABBAcurrentdevdone.

Round21 semanticprofileDONE23targets,activeworker15lockacquire1694sample8.73s/release1699sample6.85s;otherswait32NOTCPUbusy. Exactcoredisassembled/hasheschecked;SEMANTIC-PROFILE.md,rawcommitted58893889. OnlyactiveCIwatchbash-3779f68ed4704256run46986660946. ROUND21.md. O3pending,not30s.

Round22 strictstartupgateauditadded+testsPASS(currentdevexplicitover-budget),profilesummaryv2identity-safe+tests,archivehashmatches. Newfilesuncommitted. CI46986660946watchbash-3779f68ed4704256onlyactive. ROUND22.md. No30sclaim.

Round23 CIseedstillongoingwatchbash-3779f68ed4704256;postfailurepublicVFSsourcecatdiagnosticACTIVEbash-d6b413f737a249c0 outputpublic-edit-source-diagnostic. Gate/profile/sourcehelpercommittedae743e42,11testsPASS. ROUND23.md. Twoactivejobs,goal30sunmet.

Round24 publicreadbackDONEactualeditedVFSsourceexactmatchyetstaleoldoutput;source-auditPASS,committede04b1cd8. OneanalyzerthreadexactbundlecopydiagnosticACTIVEbash-b275db8ffdf14dbd outputanalyzer-one-thread(default2underHC4). Core/cache/readinessunchanged. CIwatchbash-3779f68ed4704256otheractivejob. ROUND24.md. 30sunmet.

Round25 one-threadDONE86/59s vs2threadsamehost76/64s,semanticworkshiftsearlier~39sactivation;rejectoptimization,no30s. Bothauditover-budget;231originalpreviewfilesarchiveverified(newverifier3testsPASS). OnlyactiveCIwatchbash-3779f68ed4704256run46986660946. ROUND25.md. No further1threadworkneeded.

Round26 verifiedactualhotfunctionbatchingpresent:8functions1612staticregions/1001singleaccess,notdynamicfrequencyorjustificationforlargerlockscope. Newclassifier3testsPASS;ROUND26.md. OnlyactivejobCIwatchbash-3779f68ed4704256run46986660946seedstillbuild. Goalnot30s.

Round27 fourthreadDONE91/59s,activation+semantic44/38s~same2thread42/37s;alloverbudget. Stopthreadcountprobes;noadoption/defaultchange. Bothcopiesidentityverified230unchangedfiles;analyzer-thread-comparison-all.json. OnlyactiveCIwatchbash-3779f68ed4704256run46986660946. ROUND27.md.

Round28 sourcebuilt46938130534vsfixedpublicABBAACTIVEbash-cd056935ff2a460b outputpublished-source-candidate-abba,ensuresstartup/Cargoidentitysame. AfterfinishsummarythenTHIScandidate4runrequired. CIwatchbash-3779f68ed4704256otheractive,seednoartifacts. ClockauditstrengthenedhistoricalABBAreauditPASS;ROUND28.md. No30s.

Round29 sourceABBAFAILEDstrictcommandechoaudit(thirdvisitinitialanalyzerloginterleaving);preservednotaccepted. Sharedvisibleoverlay+1squietpreparationaddedbotharms,NEWfullABBAactivebash-9115834a2ee94f8e outputpublished-source-candidate-abba-quiet. CIwatchbash-3779f68ed4704256otheractive. ROUND29.md. Needsummaryand4runcorrectness,no30s.

Round30 CORRECTION: earlierdevABBAandcandidate4runALREADYsame sourceCI46938130534;noidentitygap,rawrootsassertedcomparison-identity-correction.json. NewquietABBAisreplication,don'trepeat4runasmissing(existingreauditPASS). ActivejobsquietABBA bash-9115834a2ee94f8e andCIwatchbash-3779f68ed4704256. CIstillseed. ROUND30.md,goal30sunmet.

QuietABBA completedexit0+independentauditPASS;initialmedians7489→7418ms(~same),unchanged1095→942ms,earlier43/69%speedupsNOTreplicated. QUIET-REPLICATION.md/reportupdatednoaggregation. OnlyactiveCIwatchbash-3779f68ed4704256. SourceCargo/correctnessdone,30snotdone.

Round31 interval-onlygraphpoll5s→500msdiagnosticACTIVEbash-3c13abee7cc14cf6 outputgraph-poll-500ms,230filesidentityunchanged;gatesnotweakened. CIwatchbash-3779f68ed4704256stillseed,noartifactsqueryround31. ROUND31.md. Cargoquietreplicationdone5043d4bb. Needresultnotanotherthreadprobe.

GraphpollprobeFAILEDexit1frameDetached,hostkernel08:36:25JSTglobalOOMkilledchromePID3588937. No completedvisits,no speedclaim. GRAPH-POLL-FAILURE.md rawkernel+result;don'tblindbrowserretryorchangehostswap/unrelatedprocesses. OnlyactiveCIwatchbash-3779f68ed4704256. Needcheckmemoryheadroombeforebrowserwork.

Round32 CIseedSUCCESScheckpoint193MBpreserved! DownloadACTIVEbash-c123b7d976644439(logsavailable,cachepending),thenrunindependentauditcommandROUND32.md. CIwatchbash-3779f68ed4704256continueslaterstages. Hostswapfull,no browserretry. 30sunmet;sourceCargoalreadydone.

Round33 seeddownloadDONEindependent8outputhash/proofPASScheckpoint-seed-audit.json;newcumulativephasecontract3testsPASS. CIadvancedlower. OnlyactiveCIwatchbash-3779f68ed4704256. ROUND33.md lowerauditrequirespriorseedJSON. No30s/finalartifactyet.

Round34 CIloweractualbuildinprogress(id143877499352),watchbash-3779f68ed4704256onlyactive. Addedopt-inmemoryguard6GiBpreflight/1GiBownedbrowserclose;3testsPASS,hostpreflightREFUSED4.2GiB,no browserlaunched. ROUND34.md. SourceCargodone,goal30sunmet.

Round35 graphpollABBAhostedCI46998508427onISOLATEDbranchperf/graph-poll-diagnostic-20261203 headb673d3a7;watchbash-1ecdaa94886c4675. Doesnotcanceloptimizer46986660946(lower),watchbash-3779f68ed4704256. Twoactivejobs,localOOMpressureavoidbrowser. ROUND35.md;strictgatesintact,goal30sunmet.

Round36 graphCI46998508427activelyABBAmeasuring;optimizer46986660946lowerongoing. Graphsummaryauditorstrengthened/tested8combinedPASS;rerunonrawartifactafterfinish. Activewatchesbash-1ecdaa94886c4675(graph),bash-3779f68ed4704256(optimizer). ROUND36.md. No30sclaim.

Round37 actualseedcompilerfeaturesverified(clock/reset/waiter-aware,coalescing,nodebug-log),new2testsPASScheckpoint-seed-feature-audit.json. GraphCIstillABBA/noartifact. Watchesbash-1ecdaa94886c4675andbash-3779f68ed4704256active. ROUND37.md. Goal30snotmet.

Round38 graphCI46998508427DONEsuccess,all8>30s,coldmedian49.88→48.34reload47.35→47.93;no consistentbenefit,REJECT500mssourcechange. GRAPH-POLL-RESULT.md+raw/independentauditsPASS. Onlyactiveoptimizerwatchbash-3779f68ed4704256lowerstillbuilding. ROUND38.md. No30s.

Round39 preparedboundedprotocolmetadataobserver+exactbundlehooks(test2PASS/nodecheck),NO browsertraceyet. OptionalcaptureRUBRC_PROTOCOL_TRACE_CAPTURE=1 added. NeedisolatedhostedCIoncompleteddiagnosticbranchnotoptimizerref;ROUND39.mdnextsteps. Optimizerlowerstillrunningonlywatchbash-3779f68ed4704256. No30s.

Round40 protocolCI47001734803onisolatedbranchb6debf87ACTIVEwatchbash-569a184ecae84ff1;artifactprefixgraph-poll-diagnostic-47001734803. Instrumentedcapturesrejectedbyacceptanceaudit,8testsPASS. Localprotocolsummarizeruncommittedneedtests. Optimizerwatchbash-3779f68ed4704256stillactive. ROUND40.md. No30s.

Round41 protocolCI47001734803DONEtraceprovesno pre-readyedit/cancelstorm;ordinaryinlay/codeaction18s vsfinalprobe0.3s(notCPU/dupcausality). PROTOCOL-TRACE-RESULT.md. OptimizerLOWERsuccessCOMPONENTbuilding. LowerdownloadACTIVEbash-d740f10b72c54fe0,auditcommandROUND41.mdaftercompletion. Otheractiveoptimizerwatchbash-3779f68ed4704256. Goal30sunmet.

Round42 CRITICALlowerindependentauditFAILEDfreshkeyb3cd...!=seednext3fae...;8restoredproofspass,needlowerinputnondeterminismdiagnosisnotwaive. lower-continuation-mismatch.json/ROUND42.md. Lowerdownloadcollected. ProviderABBA47019061680head7e148a04ACTIVEwatchbash-87194206895549bb,32lifecycle+6auditPASS. Optimizerwatchbash-3779f68ed4704256activecomponent. No30s.

Round43 providerABBA47019061680DONEnegativecold48.17→47.55reload46.80→48.07reject. OptimizercomponentCIpassedBUT8hits+freshLOWERING(inputdrift),sameoutputSHA03a092...,notactualcomponentprogress;finishactiveunlimited. ContractFAILEDretained;nextIdentitycaptureaddedtestsPASSfutureonly. ROUND43.md/lowering-repeat-comparison.json. Onlywatchbash-3779f68ed4704256active. Goal30sunmet.

Round44 concreteWVLpostCombineHashMaphostimports→droppedVec→functionindex/bodyorderhazardfoundatpinnedclean77f45543. Actual6imports/5wrapexports;Rustprobe64runs62orders,sortcontrol1PASS. NOTfullpipelinecausalproof/worktreeunchanged. ROUND44.mdrepro/nextsteps. Optimizerfinishactiveonlywatchbash-3779f68ed4704256. Goal30sunmet.

Round45 isolatedWVLarchivecopytarget/.../wvl-order-regression actualPostCombine32repeat+validationtestcompilingbash-0cdb18e0cc8448bb(logpost-combine-red-test.log). Test/fixpatchessavedfixNOTappliedawaitred;protectedworktreeunchanged. ROUND45.mdcommands/nextsteps. Optimizerfinishwatchbash-3779f68ed4704256active. Goal30sunmet.

Round46 futurememory-lock-buildstartup-onlystrictphaseauditwired+priorauditrequiredBEFOREbuild;YAML/testsPASS,no currentCIchange. RedactualWVLteststillcompilingbash-0cdb18e0cc8448bb,don'tedituntilfinish. Otheractivewatchbash-3779f68ed4704256. ROUND46.md. Goal30sunmet.

Round47 ACTUALWVLred→green: initial--bin0testsinvalid,correct--libfailedbytesiteration1;2linesortappliedISOLATEONLYall19postCombinetestsPASSincl32repeats+validator. Logs/patchesROUND47.md. Newstopidentityauditor/testsPASS. Protectedworktree/pinunchanged. Onlyoptimizerwatchbash-3779f68ed4704256finishactive. Goal30sunmet.

Round48 isolatedWVLfixalllibrary87PASS1existingignoredincl32repeat+explicitcallremap[2..7]. Completepatch+source/dependencyidentitysavedpost-combine-complete-fix.*,ROUND48.md. Pin/protectedcheckoutunchanged;notfullhugeCIinputproof. Onlyoptimizerwatchbash-3779f68ed4704256finishactive. Goal30sunmet.

Round49 finalCargoopt-inmemoryguardwiredsamemode/SHAallABBAarms,tests+legacyquietreauditPASS. No browser/newtiming. Optimizerfinishactive,nofinalpreview;onlywatchbash-3779f68ed4704256. ROUND49.mdprocedure;don'tpoolold/newharness. Goal30sunmet.

Round50 recoveredexactverifiedCIpremergecounts[1257,76612,110976,33956,18321,1672],context+ignoredmanualfullpipelineReplaycompiledtestsPASS,NOTexecuted(lowfreeSwap32MiB). ROUND50.md/replaypatch/procedure. Onlyoptimizerwatchbash-3779f68ed4704256finishactive. Goal30sunmet.

Round51 realinputloweringreplayCI47033185148head34f8c7fe isolatedbranchACTIVEwatchbash-bb3825dd7cd9432a;seedproof→fixedpipeline2x→cmp,12GiBvirtual/15min each/job55min. ROUND51.md. Originaloptimizerfinishwatchbash-3779f68ed4704256stillactive. Goal30sunmet.

Round52 publicsnapshotread-onlyreaudit83localfiles+3currentremoteHTML/entry/manifestPASS(notallremotepayload/sysroot). ROUND52.md. Optimizerfinishactivewatchbash-3779f68ed4704256,replaycompileactivewatchbash-bb3825dd7cd9432a. No30s.

Round53 fullrealinputreplay47033949295SUCCESS2xexactSHAd75e05...~26s/~1.81GiBRSS,87testsPASS;first47033185148missingwasm-optfixedpinnedBinaryen131. Rawartifacts+independentauditROUND53.md. SortfixNOTinoriginalCI/pin. Onlyoptimizerwatchbash-3779f68ed4704256activefinish. Goalbrowser30sunmet.

Round54 final-candidate-cargo hostedCIprepared(notdispatched)preview_run input,strictpublic83restore/archiveidentity/guardedABBA+candidate4run. YAML/testsPASSROUND54.md. Optimizerfinish143979153481active/nopreviewonlywatchbash-3779f68ed4704256. DispatchfutureonisolatedbranchONLYafterartifact. Goal30sunmet.

Round55 finalCargoCIproducer-success/sourceSHA+packagedO3/profile/evidencehashbindingadded2testsPASS,notdispatched. ROUND55.md. Optimizerfinishactiveonlywatchbash-3779f68ed4704256. Goal30sunmet.

Round56 standaloneLOCALWVLfixcommit74998ca2separateclone/formattedtestsPASS,formatpatchsaved;NOTpushed/pinunchanged. ROUND56.md. Optimizerfinishactive/nofinalpreviewonlywatchbash-3779f68ed4704256. Goal30sunmet.

Round57 OPTIMIZER46986660946DONEsuccess,startupcold42.05/reload41.05s(not30),coldemptydiagnosticsindependentauditREJECTED;markerwait/readracefixinprogressneedtests. FinalCargo47056177702head a928c164watchbash-46081ca4d5d1400aACTIVE. Downloadstartup/finish/previewbash-fab2e314b1f64bbfACTIVE;startupalreadyavailable. ROUND57.md nextsteps. Oldoptimizerwatchcollected. GoalNOTcomplete.

Delegation pool/standard refused authorization; do not bypass. No publicdeployment/defaultenablement. Preserve unrelated dirty/untracked from prior investigation. PLAN.md/PUBLISHED-DISCOVERY.md contain prior facts.
