# Targeted disassembly helper

2026-11-29. Core has242282functions and no name section. Whole-file instruction printing can create multi-GB text. scripts/ci/extract_wasm_functions.py instead retains selected bodies with original function indices while substituting unreachable for unselected bodies and removes data/element/start/data-count/custom sections. It is NON-EXECUTABLE and not generally valid (e.g. removed referenced data); only wasm-tools print consumption is intended. No benchmark/production asset is changed.

Verification commands:
```
python3 scripts/ci/extract_wasm_functions_test.py
python3 scripts/ci/extract_wasm_functions.py target/startup-js-boundary-20261126/restored-core.wasm docs/results/cargo-stall-20261129/slicer-smoke.wasm 41
wasm-tools print docs/results/cargo-stall-20261129/slicer-smoke.wasm --skeleton > target/cargo-stall-slice-smoke.wat
```
Both tests and real-core printing pass. Input SHA in slicer-smoke.json must match retained verified1448142480a5d35519f5eb7048e1a4b684cb94ae3bc31ad09ae6bb276a665d25. Metadata originalBodyStart/sliceBodyStart permits mapping printed instruction offset back to original. No symbol/source mapping claimed. Selected index41 is smoke only; actual worker frame indices pending corrected run46249694817 at7cbf8c30, watch bash-a0d8fef517b045d1.
