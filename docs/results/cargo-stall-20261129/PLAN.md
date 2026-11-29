# Cargo stall diagnosis

2026-11-29 JST. User explicitly said proceed after scoped optimization concluded. Goal: diagnose common initial Cargo stall, limited root-cause fix if established, no deployment/default experiment enablement/independent-memory redesign.

Source start ed0b4c31. Existing dirty lsp_opt.wasm/vfs.js/worker.ts untouched. Standard pool delegation attempted once and denied authorization by session configuration; no bypass/retries or agent work assumed. Parent proceeds locally.

Retained all-arm evidence45965528969 shows cargo27/rustc31/stderr117bytes/wait=cargo-main in all4arms. Extracted transitions session-0-off-transitions.log show RUSTC_RUN_LOCK acquisition and earlier rustc invocations returning, last invocation31 enters _main with no return. Existing wait=cargo-main is coarse outer state, not proof of Cargo lock root cause. stderr bytes inaccessible through existing snapshot API.

Next controlled diagnostic uses exact retained core/adapter+reconstructed memory limits as validated frontend comparison. OnlyOFF single browser, cold+second navigation and actual Cargo UI workload. A private preview JS prefix records imported memory (does not wrap hot imported calls). After180s incomplete observation, pause each live target briefly to collect frames and profiler memory identity, then resume/disable debugger. Scan one utility shared memory for limited panic/failure string contexts (<=12matches per needle, <=5needles, <=1memory). These may be static constants and MUST NOT be called executed stderr without corroboration. No full memory dump/no network exfiltration, only local generated fixture state saved as CI artifact. Diagnostic timings are not acceptance times. Node15tests pass (2probe+13Cargo). Scope includes original instantiation exception preservation and capped search.

Workflow stdlib-cache-ci mode=cargo-stall-diagnostic uses reusable startup-frontend-comparison diagnose_stall=true. Artifacts under usual frontend-init-comparison run artifact. No production Rust or TS runtime changed. If core lacks symbols, use Wasm function indices/offsets and source mapping for next step; no speculative lock fix.
