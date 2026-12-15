# First source-candidate Cargo execution on local Chrome

2026-11-30JST, unchangedsourcepreviewCI46296735187 core49bc33c2 verifiedfromBrotliparts. LocalChrome via /usr/bin/google-chrome,notCIChrome150. Harness38ed67a8 with explicitdebugpromptoption,oldfixedoffsetsdisabled. Command in CURRENT andparentlogs; no source/previewcodefix.

InitialCargo PASS observed freshBASE marker + identicalreturneddebugprompt + runtime run/idle + sourceack. 11230.312ms. Nativeguestexplicitexitnotavailable (exitCode=null); notperformanceacceptance. Cold213424ms/reload202567ms editor>30s.

Secondworkload sourceacktrue butsetupfails BEFOREclick. Capturedbaselineendswithsingle'/' midxtermrowrender, notcompleteprompt. Subsequentfailurestate hasfull '/ $ [vfs-shell-debug] prompt:return tid=ThreadId(2)'. Thuswait→capture nonatomicrepaint canrejectsetup. Addedboundedsetupretry (15s), disposepartialcapture,reinstall untilstrictwholeprompt; DOESNOTsubmitcommands orrelaxcompletion. Node suitepass partial-prompt-tests.log. Noeditedobservationyet.

ClosedBroadcastChannelerrorstillreported; overallFAIL, neverignorepageerrors. Couldbeafterrestoration/debugger buttimestamporderingnotavailablethisrun. Newharnesseventtimestampswillcaptureordering. Localretryoutputsource-candidate-local-retry monitorbash-255b328a7d9140e4 ACTIVE. Firstexecution evidence supports source-levelentryreset, but onebuildchangesmorethanentryresetsoavoidsole-causeclaim.
