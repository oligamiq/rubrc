# Source-built combined candidate prepared

2026-12-03 JST. Trace-off diagnostic finished, actualcold/reloadeditorPASS115581/83987ms vs unchanged107635/98155ms. Coldnotimproved/reloadshorter; sequentialsinglepairs are noisy, no overall speedclaim andstill>30s. Disablingtracealoneinsufficient.

Prepared private workflow release-startup-candidate.yml, explicit dispatchmode in stdlib-cache-ci.yml. Same coherent fixes+waiter-aware/batching-on/dev512MiB but adds existing shellsysroot-read-coalescing flag, single-init frontend1, detailedtrace0. This combined sourcebuild regenerates matching adapter+core+cache instead of trusting patchedbundles/dirtybindings. No publicdeployment/defaultchanges. stdlib_cache.sh onlyappends shellfeaturewhenexplicitRUBRC_SYSROOT_READ_COALESCING=1; default0 preservespriorbuild. YAMLparse/bash-n/scopeddiffcheckPASS. Not dispatched yet: nativecoalescingtests runningbash-82e12e18ad7d4b73,logcoalescing-native-tests.log. Needcollectandinspect,thencommit+dispatch.

PublicCargo exactclipboardprobe started aftertrace-offbrowserclosed: bash-6bab719b72dc49fd outputpublic-cargo-clipboard-probe. Sourcepaste/copyroundtriprequiredbeforeCompile. No parallelbrowserexperiments. NativebuildmayuseCPU,so publicprobe remains exploratorynotperformanceacceptance.

Nextcollect2jobs,fixanynativeissuesbeforeCI,commitnewworkflow+results andlaunchoneprivatecandidatebuild. Need preserveallrawdiagnosticresults separately fromfinalacceptance.
