# Trace actual transformed unreachable origin

2026-11-29. Previous candidate flagclear insufficient; next run uses original baseline core without flagclear and adds only per-worker mutable global19=last originalPC setting rustc global9 to1. No imported callback/hotmemorylocks/controlflow change, but diagnostic instrumentation still not acceptance timing. Trace overwritten on successiveflag1 events; last-PC not necessarily first/rootcause.

Read-only Rust wasmparser scanner verification/cargo-stall-trace scans genuine instruction boundaries for i32.const1→global.set9; records exactoriginalPC,function,afteroffset in flag-sites.json. Python instrumenter verifies every site byte on SHA-allowlisted core144814..., appends mutablei32global19 without changing any existing globalindices, injects originalPC assignment afterflag1. All other sections preserved; sections/body sizes updated. No pattern searching raw immediates. Exact modifiedcore validates with wasm-tools. Tiny fixture verifies originalreturn7/flag1 unchanged and trace literal encoded; wrongglobalcount rejected. Logs flag-sites-build,flag-trace-tests,flag-trace-validation. Cargo.lock pins scanner dependencies.

Reproduction:
```
cargo run --locked --release --manifest-path verification/cargo-stall-trace/Cargo.toml -- target/startup-js-boundary-20261126/restored-core.wasm > flag-sites.json
python3 scripts/ci/trace_rustc_flag_test.py
python3 scripts/ci/trace_rustc_flag.py target/startup-js-boundary-20261126/restored-core.wasm docs/results/cargo-stall-20261129/flag-sites.json target/cargo-stall-flag-traced.wasm
wasm-tools validate target/cargo-stall-flag-traced.wasm
```
Input patch_thread_flag=false required; trace allowlist rejects combination rather than ambiguously mixing offset bases. CI cargo-stall-diagnostic,cargo_thread_flag_trace=true, first6Wasm frameglobals capture global19. Map returnedPC to exactoriginalsite and disassemble caller. No production runtime/pinnedWVL modification, no deployment/defaultenablement.
