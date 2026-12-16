# One failed-only retry after runner communication loss

2026-12-04 10:48 JST, resumed goal round1. Repository HEAD367bc1b0. Read optimizer_memory.sh and stdlib_cache.sh:64GiB added swap, unlimited memory high/max, finalcore OOMScoreAdjust500/OOMPolicykill, 180min strong-profile optimizer deadline. Resource pressure plausible but not diagnosed. Failed job left build step in_progress/no failure step; first-attempt annotations retained. No workflow/source/settings changed to avoid unverified checkpoint mixing.

Confirmed remote attempt1 completed failure, component artifacts unexpired (cacheexpiresDec06 22:48UTC). Issued ONCE `gh run rerun 47177831619 --failed`, exit0. GET run and attempts/2/jobs saved as finish-retry-attempt2-run.json/jobs.json. Audit asserts attempt2/source571125a3b4e32d815b134424a4ac7435ac9b6386; onlyactivejobfinish/build144751482113, noactive seed/lower/component. API may list successful previous jobs under new attempt; this does not mean they recompiled. finish-retry-attempt2-audit.json confirms dispatch only.

Only active managed watcher bash-c3e3afb601634ae5 (120s interval); priorwatch collectedexit1. All shortjobscollected. Do not repeatwaitpolling or rerun again blindly. If runnerlossrecursinspectresourceisolationbeforeanothertrial. No newstartuptiming/Cargo; goalunfinished. When complete collect attempt2finishcache/logs/preview/startup, verifyexact10prefix/fresh11th and allbytes, then separate-refCargo comparison with samearchive. Preserve run_attempt2 provenance and firstattemptfailure.

Initial `gh run view --json attempt` rejected unsupportedfield(exit1); correctedtoAPIrun_attempt, not an infrastructure issue.
