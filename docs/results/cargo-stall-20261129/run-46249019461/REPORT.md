# First targeted diagnostic (partial)

Run46249019461 at1032b43c,2026-11-29; exact retained core, private preview prefix recording memory. Cargo initial compile still fails180s; process reports failure correctly. Artifact preserved. No production fix yet.

Diagnostic bug: type whitelist included worker but Puppeteer dedicated workers can be type other; targets array captured only2pages, no worker stacks. Correct next harness selects same-origin targets like existing host-profile script, and adds mocked type-other regression. Also concurrently await pause command+event to observe event timeout rejection promptly. No retry before completed result inspected.

Memory scan succeeded on utility shared buffer1609826304bytes. It contains formatted strings e.g. thread main panicked at compiler/rustc_session/src/filesearch.rs:199:62 Failed finding sysroot: current_dll_path not supported, rustc1.83.0-dev, at offsets18005358/18356126/21805854. It also includes static panic strings and Rust source doc examples. These are candidate historical/dynamic bytes, NOT identified as current rustc31stderr117bytes. Earlier RA metadata failures may explain them. No claim that sysroot panic caused current stall. Scan cap12/needle favors low addresses, so misses later allocations; next diagnostic prioritize worker stack first instead of widening blind dump.

Retained core has no name custom section (core-sections.log);242282defined funcs, code444058784bytes, data54394031bytes. Wasm index/offset trace will need precise disassembly or previous unstripped build artifact for symbolization. PinnedWVL remains unmodified.
