# Initial Rust wait-path audit (parent, read-only)

2026-11-29. Sourceed0b4c31 plus diagnostic-only harness1032b43c. Distinguish current source from retained previewff3e160d; no assertion of byte-equivalent Rust binary.

Observed transition trace: initial rustc calls2/4/6/etc return; command Cargo27 performs rustc28/29/30 then31 enters _main and never records return. Snapshot cargo-main wait is set around entire cargo_opt::_main at lib.rs:369-375, so it does not locate actual thread lock. RUSTC_RUN_LOCK is acquired before run_rustc_invocation; last rustc31 stage indicates executing rustc, not necessarily waiting to acquire its outer lock.

run_rustc_invocation(lib.rs:282-335) installs global CHILD_PROCESS_STDIO via guard and only drains/restores after run returns. ChildProcessStdio(lib.rs:128-218) keeps stdout/stderr in VirtualPipe, so stderr117bytes can remain buffered when rustc fails to return.117bytes alone is not evidence of pipe capacity full; need actual bytes and stack. guard stores owner ThreadId; audit callbacks next if worker stack implicates stdio.

run_rustc(lib.rs:396-427) resets RUSTC_EXIT_STATUS, per-thread active guard, memory reserve, guest_reset then guest_main. proc_exit(process.rs:16-37) records exit status and sets WrapUnreachable flag for cargo/rustc even nonzero; no trace here proves exit happened. Panic/unwind catch around invocation only runs if Wasm/Rust flow unwinds; blocked workers won't reach it.

No speculative fix made. Focused hosted diagnostic46249019461 at1032b43c now queued/running, watch job bash-35a863955fd04e11. Capture native debugger worker frames (Wasm offsets), then bounded candidate panic contexts from one shared memory. Dynamic error vs static text must be distinguished. Raw stderr capture may require subsequent exact heap location extraction or production-debug rebuild if this does not identify it. No full memory export or benchmark claim.
