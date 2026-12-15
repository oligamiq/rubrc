# Atomic inode mutation candidates (not runtime integrated)

2026-11-30JST parentd83b2bcc. Added appsource module mutable_file_ops.rs, importedonlybyisolatedharness; no appmoduledeclaration/feature/default/runtimechange. ImmutablepinnedWVLnotmodified. UsesexistingpublicinodeDashMapguard tochangebytes+mtime/ctimetogether, no extra globalmutex. Acceptsonlyhost-ownedbytes so guestmemorycallbacks areoutsideinodecriticalsection. Existingfilesystemstat locks sameinodemap; separatecallsarenotatransaction.

Implemented helperoperations: offsetwrite and atomicappend, resize/grow-onlyallocate, editorwholefilereplace(identicalno-op), NOW/explicitsettimes. Emptywrite doesnotextendortouchmtime. Arithmetic/mtimeoverflowchecksandtry_reservebeforevisiblemutation. Hostallocationfailuremayconsumeclocktickbutmustnotchangecontentsorvisiblemetadata. Clocktickstrictlyordersimplicitchanges; explicitrewinds remainexact. Descriptorrights/cursor/symlinkresolution/ROmountchecks NOTprovidedbyhelpers, mustremaincallerresponsibility. Creation/invoked.timestamp(emptyfile)/pathopen integration stillpending; no claimcompleteFSsemantics.

Commands:
- rustfmt --edition2024 onnewmodules/tests.
- cargo test --locked --manifest-path verification/cargo-stall-regressions/Cargo.toml →16pass(initial4newtests) atomic-file-ops-tests.log; afteraddingactualmutationCargoanchor test→17pass atomic-file-ops-rewind-tests.log.
- cargo check --locked --manifest-path verification/cargo-stall-regressions/Cargo.toml --target wasm32-wasip1-threads →PASS atomic-file-ops-wasi-check.log.

Newtests: writeholes/truncate/grow/NOW/sharedclock/explicitrewind; emptywriteanderroratomicity;32concurrentappenders preserveall8byterecords andtimestampsteps; lockedreader seesmatchingcontent+mtime during1000replacements; actualhelpersequence source→buildanchor→midbuildedit→depinfowrite+rewind remainsstale, nextbuildbecomesfreshandidenticaleditorsyncdoesnotdirty. These arelocalnativeactualinodefixtures, NOTbrowserWASIhookcoverage.

Next integratebehindseparatedefaultOFFfeature, keepingexistingbaseline intact. fdwrite mustcopyguestiovecs beforeinodeguard whilemaintainingdescriptorcursorlock; pathcreation/truncation requiresatomicmetadata beforepublication (avoidposthocstampgap). Readonlymount,rights,descriptorallocation/renumberlocks unchanged. Neednew-filecreationhelper orLFSadapter ratherthan blindstamp onO_CREAT existingfiles. set_times ctime behavior notyetfullPOSIX; considerbeforeclaimingallmetadatafixed. Appdefault/fullfeature124tests+WASIcheck beforemergedbuild; repeatbrowser unchangedshouldnotcompile. Alljobsfinished; publicdeploy/defaultenablement/independentmemorynone.
