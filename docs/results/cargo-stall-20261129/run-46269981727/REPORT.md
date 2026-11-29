# Actual117stderr bytes are successful dep-info notification, not panic

Run46269981727 ate5726af4,2026-11-29, private exact-core threadflag candidate still enabled. Cargo initial compile again180s incomplete. Pending stderr deque decoded read-only using func52/48-derived exact offsets:

```
{"$message_type":"artifact","artifact":"/target/wasm32-wasip1/debug/deps/main-6706044ec27f8078.d","emit":"dep-info"}
```

capacity117,length117,no truncation; raw hex+ptr in frontend-measurements/stall.json pendingStderr. Thus prior117byte observation is NOT current panic/error text, nor proof buffer too small. It records dep-info generated before codegen wait. Earlier arbitrary-memory sysrootpanic strings must remain unrelated historical candidates.

Stale-flag reset did not fix app in two runs, so no production fix/enablement claimed. Need identify where childworker sets flag1 (original transformed unreachable). Next scoped diagnostic could record original instruction offset when unreachable transformation sets flag1, per-worker extra global with unchanged original flag semantics, then read via already verified globals JSON. Validate tiny fixture and exact-core binary before run; do not turn panic into successful completion. Alternatively exact debug rebuild with child exit events. No active jobs; all artifacts collected.
