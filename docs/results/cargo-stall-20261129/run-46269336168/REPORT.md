# RETRACTED candidate conclusion — original compressed core actually loaded

**Correction2026-11-29:** This run did NOT execute the patchedcore. Rawfile was replaced but productionloader used original Brotli parts. Assertions below that flagclear failed or fresh abnormalexit happened after reset are INVALID. Original text retained for audit only. See [transport investigation](../run-46270954436/REPORT.md). Originalcore runtime observations remain valid; candidate efficacy is untested.

## Original superseded interpretation

Run46269336168 atf211d715,2026-11-29. Disposable exact-core patch only rustc thread entry185192 clears global9. ChangedSHA recorded host-diagnostic/thread-flag-fixed.patch.json; identity coreSha agrees. No production/pinnedWVL changes.

Initial Cargo still times out180s; cannot promote candidate as fix. Main same MPMC park state/readLock0. Unlike previous run, another rustc worker remains active in __vfs_atomic_wait32→184888→184858… with rustcflag0/TLS26602360, while returned workerTLS26678664 still flag1 despite entry reset. This demonstrates fresh abnormal exit can occur after reset; staleflag alone insufficient. Scheduling varies so changed worker distribution isn't proof candidate removes a particular failure. Do not suppress errors to manufacture success.

Independent read-only disassembly of func668→52→48 identifies actual childstderr deque at1120628(capacity,ptr,head,len), length field1120640. New bounded4096byte read-only diagnostic+wrappeddeque test passes. Next run retains candidate only to expose current childworker failure and reads exact pending stderr rather than arbitrary panic strings. Raw alltargets/flags retained. Next root-cause question: active rustc child waiting and sibling exits flag1; determine actual emitted error/abort origin before production fix.
