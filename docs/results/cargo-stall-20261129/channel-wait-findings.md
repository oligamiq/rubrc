# Narrowing rustc wait to codegen channel

2026-11-29, read-only analysis while46250493145 captures locals. Runtime core exactSHA144814... known. Current checked-in rustc_opt.wasm identity in guest-binary-identity.json; independent match to original CI guest input pending, so source association provisional.

Current original guest data has3passive segments. Gueststart31 instructions initialize segment1 at1050240 with24660980bytes. Reading retained merged function callsite constants at matching guest addresses gives:
-2053212 => std/src/sync/mpmc/list.rs:452:57
-2053196 => list.rs:450:42
-2055904 => std/src/sync/mpmc/waker.rs:58:40
-2052420 => compiler/rustc_codegen_ssa/src/base.rs:615:50
-25624788 => use of std::thread::current() is not possible after the thread's local data has been destroyed (constant only, NOT actual error).

Raw decoded addresses/words/source in run-46249694817/callsite-constants.json. Runtime frames and instruction sequence show parked main rustc awaiting MPMC channel, consistent with async codegen pipeline, not general Cargo outer lock. Upstream1.83 reference (not exact fork) https://raw.githubusercontent.com/rust-lang/rust/1.83.0/compiler/rustc_codegen_ssa/src/back/write.rs has OngoingCodegen::join calling shared_emitter_main.check(sess,true) (blocking recv), then coordinator.join. Need exact source/argument state to separate this from wait_for_signal_to_codegen_item and other channels.

Hypotheses for next test: coordinator not executed on reusable worker; channel/TLS state corrupt after rustc resets; completed coordinator leaves sender clone alive; missing notify. No production patch justified yet. Threehostpool workers captured in func252, no other rustc stack among captured18. Inspect actual locals and pool behavior before asserting starvation/deadlock. Some non-thread workers timed out; paused captures sequential not globally simultaneous.
