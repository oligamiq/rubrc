# Opt-in deferred didOpen ordering prototype

Recoveryround35. Read installed vscode-languageclient textSynchronization.js23–53: initialopenmiddlewarepromise is caught asynchronously, not awaited by register/initialize. This supports (not end-to-end proof) client.start completing whilefirstopenpending.

RustDocumentSync optionalbeforeDidOpen(signal), defaultabsent/no productioncaller. Deferredbranch snapshots liveTextDocumentAFTERgate, strictmirrorslatest, retriesifversionchangesduringwrite, recordsopenedversionbeforecallingnext. didChange waits open and suppressesversionsalreadycontainedinopen; newereditsremainnormaldelivery. abort/dispose abortpendinggate. Legacybranchpreserved.

28DenotestsPASS across deferred_document_sync_test/document_activation_gate_test/rust_document_sync_test (4newdeferred+4gate+20legacy). Newcoverageeditduringgate/editduringwrite/strictfailure/abortpendingopen+change. Initialtesttypeerroruseddispose(reason)instead ofabort(reason); correctedandrawfailurepreserved. No no-check bypass. diffcheckPASS.

NOTyetwired/enabled. Remaining: explicit graceful-disposependingtest, closewhilepending, editsafteropenbeforecontinuationcompletion (liveeventversion risk), dynamicchangeparamconversion behavior, startupintegrationgraphreadyreset+strictfirstopen vs legacyreopen and abortedstartup. Mustrunbroaderclienttests/typecheck beforeexperimentalfrontendbuild. Neverclaim28unitcases establishLSPorderingunderallraces. No performanceclaim; goal30sunmet,currentCargocomplete. Noactivejobs.
