# Lower optimization running; guarded local measurement preflight

2026-12-03 JST. CI46986660946 lower/build id143877499352 is in Build to verified checkpoint or complete final phase; seed success. Activewatchbash-3779f68ed4704256 onlybackgroundjob. No finalartifact yet, no30sclaim.

FollowingactualhostOOMinround31, added opt-in RUBRC_DIAGNOSTIC_MEMORY_GUARD=1 to measure_startup_diagnostic.mjs. Beforebrowserlaunchrequires6GiBMemAvailable; every2s records/protectsbelow1GiBbyclosingonlyownedbrowser. Doesnotmodifyhostswap/unrelatedprocesses. Limit1000samples. Defaultsunchanged,notinrunningCIhead. Instrumentedguardrunmustbedistinguishedfromexistingunguardedtimings. NotaguaranteeagainstOOMbetweenchecks.

browser_memory_guard.mjs parser/preflight3testsPASSround34-memory-guard-tests.log; measure script syntaxPASS. Preflight-onlyrealhostsampleMemAvailable4434608KiB<6291456,SwapFree216592KiB: REFUSED with no browser launch; round34-memory-preflight.json. Earlierfree reports~4.7GiBavail/fullswap. Do not rerunfailedgraphpolluntilheadroom recovers; CIusesindependenthost.

Pending: lowercheckpointnotification/artifacts, auditagainstseed(nextKey3fae654d...), component,finish,actualstartupmeasure. SourceCargoandfullcorrectnessalreadydone; finalchangedartifactneedsnewCargo. Goalnotcomplete,notblockedgloballybecauseCIprogresses.
