# Avoid repeating low-evidence lock and polling optimizations

Recoveryround31. Reviewed ROUND38, ROUND72, ROUND73 and current exactcandidate startupraw. Priorblockentry+originalglobalexperiment: actualoldinput4478605→4358625staticacquires(-2.68%); fullphysicalrelocation/reset/threadpool and branchbalance gates passed, but no dynamicbrowsergain established. Safeprototype doesnotjustify promoting automatically to solve5–15sremaininggap. No lockdisable/pinchange/fullrebuild dispatched.

Prior500msgraphpollABBA: cold49.880→48.337s/reload47.353→47.927s; combinedactivation+semanticroughlyunchanged. Fasterpoll rejected then; do not rerun unchangedexperiment or count5sinterval as guaranteedgain.

CURRENTcandidate startupraw index-profile-47273720686/startup/result.json logsMessagePack35094767bytes;validation166/137ms,decode1298/1151ms,mergeactivation12/6ms. Distinguish cachemerge12ms from frontendprojectactivationseveral seconds. Shrinkingdecode alone cannot bridge remaining5+s; profiling cannot yet name recursive198941because releasecore lacksnames.

Nextpreferredboundeddiagnostic: exactcandidate protocol metadata tracing (send/receive only) alongside alreadyavailableprofile, identifying requests that span recursivework before deciding additionalpersistedqueries. Existing prepare_protocol_trace_diagnostic.mjs hardcoded OLDassets/index-B6KbuuWM.js and exactminifiedanchors, therefore NOT safe to run unchanged. Currentbundleassets/index-BL5Yd9ff.js discoveredvia glob; inspectexactanchors/hash, createisolatedcopywithstrictpatchchecks. Keeporiginalarchiveimmutable and instrumentedtimingexcluded. No diagnosticlaunched yet; noactivejobs. Startup30s unmet; currentCargo comparisoncomplete.
