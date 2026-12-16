# Finish CLI optionally rehashes all downloaded cache outputs

Added optional fifth CLIargument cache directory to audit_finish_continuation.mjs. After strict trace continuation, invokes existing verifyCacheEntry for everyoptimizeroutput, sets outputBytesVerified=true only after allpass. Withoutcache explicitfalse/trace-onlyscope. Cargo workflow remains trace-only intentionally; independent local acceptance must provide downloaded finishcache. Activebuildunchanged. 37testsPASSfinishcontinuation+optimizercheckpoint (missing/corruptmanifest/outputSHA/symlink/proofbinding etc), round160-output-integrity-tests.log;syntaxPASS. CLI integration itself still needs end-to-end fixture coverage; do not claim tests measured new candidate.

Usage after artifacts: node scripts/ci/audit_finish_continuation.mjs FINISH_LOGS COMPONENT_REPORT SOURCE_SHA OUTPUT_REPORT FINISH_CACHE. All paths must be exact run47177831619 evidence. Existing script and all cache proofs/output bytes remain required.

Lastremote05:08loweractive;onlywatchbash-0519e71a75314f02. No repeatpollthisround. Startup30s/newcandidateCargo remainpending.
