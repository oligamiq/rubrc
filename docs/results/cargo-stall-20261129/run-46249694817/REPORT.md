# Captured actual rustc wait stack

Run46249694817 at7cbf8c30,2026-11-29. Same retained core SHA1448142480a5d35519f5eb7048e1a4b684cb94ae3bc31ad09ae6bb276a665d25. Initial Cargo timeout reproduced; debugger captured live Wasm stack in rustc synchronous Cargo invocation. Not performance acceptance.

41targets:17stale targets from prior navigation failed attach,4lifecycle/editor/background timeouts,20captured including page+utility+18thread workers. Raw stall.json and worker-summary.json retain errors. Of18thread captures,1contains rustc/Cargo chain,14LSP,3hostpool. Do not treat stale targets as terminated during Cargo or claim fullworker coverage.

Actual rustc top: __vfs_atomic_wait32 →func184966→func187003→func84068→func84133→func78330…rustc_main→wasi_ext_spawn→Cargo_main→shell command. This establishes a wait inside rustc rather than a still-unacquired outer RUSTC_RUN_LOCK. No other captured rustc child thread; cause not yet established.

Exact core slice disassembly:184966 is parameterless, accesses TLS at global8+848 then waits on derived thread-state+28, expected-1, timeout-1 through1215. Parent187003 waits on object atomic offset12==0 and calls184966. This resembles thread park/channel receive, not identified symbol with name yet. Source pool queue and nested spawn remain candidates; threehostpool worker captures exist so simple all-workers-busy assumption unsupported. Memory lock release instructions appear before wait in caller; need wrapper and runtime wait address before asserting lock correctness.

Bounded instruction contexts in wait-instruction-context.txt; original/sliced offsets+SHA in slice-offsets.json. Full locally generated rustc-functions.wat is large and reproducible via slicer, not required tracked deliverable. Next run captures bounded CDP Wasm local/module property values from first6frames to identify actual waiter address/guestbase, not scan more arbitrary strings. No production change or deployment.
