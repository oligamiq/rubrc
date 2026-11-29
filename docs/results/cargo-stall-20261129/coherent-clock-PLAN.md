# Coherent mutable-file clock: implementation constraints

2026-11-30JST. Investigation only; no additional production patch yet. Existing editor-only realtime candidate remains opt-in/incomplete.

## Why output write time alone is insufficient
Cargo source at https://raw.githubusercontent.com/rust-lang/cargo/rust-1.83.0/src/cargo/core/compiler/fingerprint/mod.rs (fetched200 thissession) describes comparisons of sources to fingerprint dep-info, and rewinding dep-info mtime to invoked.timestamp captured at build start. Preserve that explicit rewind: a source edited midbuild must remain newer than the reference and force next build. Do NOT set all output metadata to completion time after Cargo returns.

Actual nativefixture cargo_anchor_clock_fixture.py createsfreshdependencyfreeproject, observescompiler-artifact.fresh=false,true; changingonlydep-info anchor to1ns causesfalse; nextunalterednativehostclockruntrue. Results cargo-anchor-clock-native/result.json. This isolates freshness criterion, not exactguestCargo-versionproof. ActualpinnedWVLtests prove guestmutationclock1/2ns. Together supporttimestampscause; needbrowserfingerprintlogs for exactreason.

## Application seam
CwdAwareFileSystem<StandardDynamicFileSystem<LFS>> alreadyoverridesfd_write,pwrite,allocate,setsize,settimes,path_settimes,path_open; editorEVENT7writeslfsdirectly. pinnedWVLmustremainreadonly. Existinglockorder target_cwds→allocation foropen andfdentry→appendlock→inode forappend; doNOTinvertoraddglobalmutexaroundblockingstdin/stdout.

Candidate design should useoneclockpolicy forallmutablefilemutations, timestampcreatedemptyfiles (invoked.timestamp),nonemptywrite/pwrite,sizechanges andNOWflags. Keepreadonlymountedrust-src immutable. Explicitatime/mtime setters must remainexact(includingepochandbackwardrewind), notclamped. Timestampglobalmonotonicity acrosssource/build-anchor writes in sameclocktick needsconsideration; perfileold+1 alone doesnotorderdifferentfiles. Nevertimestampjustonstat: thatmakesreadsdirty. NeverconditionallyrecognizeCargo filenames: implementnormalFSsemantics.

DoNOTabuse WasiAddInfo setters byrecognizingold+1 asimplicitNOW: explicitsettimeto old+1 isvalid andindistinguishable. CustomAddInfoDefault couldtimestampcreation butdoesnotfixwrite/explicitsetterambiguity. Posthocwrapper stamp introducesgapbetweendata+metadata mutations; need either narrowlydocumentedatomicityorwrapper-levelserialization sharedbyeditorandguest operations+stat. Evaluatebeforeimplementing; globalserializationmayhurtCargo performance andmustnotbeenabledbydefault.

Tests required: freshcreate anchor aftersource; unchangedwrite preserveseditor timestamp; sourceeditmidbuild remainsnewerthanexplicitrewounddepinfo; pwrite/append/truncate/allocate; missinginode/errornowrites; zero-lengthwrite/no-op; explicittimepreserved; NOWflagsvalidated; same-tickcrossinodeordering; descriptorrenumber/close races andmountedROtests. Existing124fullapptestsand7sourcefixtures remainbaseline. Needbrowserinitial/repeat/edit+unchangedafteredit andsame-buildOFF/ON afterward. No clean/resetworkarounds, no deployment.
