# Trace-off diagnostic ready; unchanged control in progress

2026-12-03 JST. Scoped investigation sources and key evidence committed/pushed98dc1417. Unrelated dirty adapters/worker/lsp wasm excluded.

Prepared target/release-gates-20261203/trace-off-diagnostic by copying verified ON preview, without single-init change. Exact guarded replacement disables selected host-call wrappers in util_cmd and thread_spawn, removes trace pump/memory polling block and after-main memory report. Existing test API and runtime/core/cache retained. JS node --check PASS, metadata hashes recorded __trace_off_diagnostic.json. Copied coherent identity metadata unchanged, but frontend modified: not equivalent to original preview or source-built release candidate. Do not use metadata alone to certify frontend identity. prepare_trace_off_diagnostic.mjs uncommitted so far.

Same-host unchanged control bash-7a56a6e6665c4703 still running; no parallel browser experiments. After control completes run trace-off diagnostic sequentially, then corrected publicCargo clipboard-roundtrip probe. Single-init results112.7s/94.3s already saved. Need actual sourcebuild after exploratory result, not deploy patched bundles.
