# Locate semantic warming boundary without weakening readiness

2026-12-04 recoveryround27. Read page/src/rust_lsp_startup.ts and rust_analyzer_readiness.ts. semantic-warming begins AFTER configuration/crategraph/writeMain/strictdidClose+didOpen; it waits currentdocument diagnostics then inlayHint response with generation/version equality. Poll interval250ms, crategraphinterval5000ms. An18sphase is not a fixed18stimer. Cannot inferCPUvsdiagnosticwaituntil exactcandidateprofile/trace; changing ready flag or omitting diagnostics is not valid optimization.

Projectactivation~9s includes graph polling and document synchronization; reducing graphinterval may cost extra expensive queries (earlier diagnostics exist) and cannot assume5sfreewin. No source changes proposed this round. Actualstdcompletion+type-errorwitness remains additional acceptance gate.

CI47273720686 exactcandidateprofile pending onlywatchbash-b2f8242dc3354040. Next inspecthotfunctions and phasecoverage; if profile does not distinguish diagnostics/inlayhint consider boundedprotocoltrace separately, not using instrumentedtimingforacceptance. CandidateCargo complete but startup30sunmet.
