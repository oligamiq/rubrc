# Subprocess LSP harness regression while analyzer build runs

Round50 CI48726324675 confirmed Build instrumented native analyzer inprogress; watcherbash-5129ed94b8b04a8c remainsactive, shortstatusjobcollected. No duplicate run.

Added realPythonchildprocess mockpeer test to existingdriver tests. ExercisesUTF8framing/serverprogressrequestresponse, cacheauditnotification, didOpen/inlay/completion, sendsSTALEv2E0308thenfreshv3E0308 and requiresv3, shutdownstderrquerycountreport andexit. 4/4PASS0.071s native-restored-driver-round50-tests.log. Diagnosticclientonlytest, NOTrealanalyzersemanticcorrectness/browserperformance. CIalreadyrunningimmutableoldertestsource; productiondriverunchanged. No newtimingresult. AwaitactualRust/cache/LSPoutcome;allpriorartifactlimitationsremain. Goal30sunmet.
