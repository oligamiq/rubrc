# Binary-level common input check

2026-12-02 JST, actualbuildsource8d384abb. Comparedbothartifact-sha256.txt, notjustGitmetadata: analyzer,rustc,Cargo,LLVM guestWasmhashesallidentical. Differentmergedcorehashesexpectedfrombatching. guest-binary-pair-audit.json containsallhashes. Pythonassertsall4guestequalityandcoreinequalityPASS.

std.salsa hashesdiffer. Eacharmgeneratescacheusingitsownbundledcore; don'treplaceonecachewithotherorclaimcachebytesidentical. ONbuild.log confirms generate-std-cache anddownloadusingbundledanalyzer (34545186bytes). Hashdifferencealonecannotestablishsemanticcorruptionnoritsabsence. Actualbrowsercacheconsumption/editorstartup+postCargohealthremainrequired. OfflineguestchecksumcomparisonisCIevidenceaudit,notlocalrawguestrebuild.

Local cache transport follow-up after downloads completed: Python read each std-cache.json, required version1 and exact hash-indexed filenames, validated each part size, streamed both parts into SHA256, checked total size and matched build artifact-sha256.txt target/std.salsa. Both PASS, each34545186bytes/2parts; local-cache-transport-verified.json. This rules out mixing the two published cache transports or corruption during download, not semantic equivalence/cache-hit performance.

No CIchange/newmeasurements; ONpreviewdownloadbash-252c51bdc9b541ffongoing; fullCIwatchbash-039becbdc0464a71awaitscompletion. No repeatedmonitorpoll thisstep.
