type ThreadStart = (tid: number, arg: number) => void;

// Measurement branch only. Read capacities after failure, not on normal calls.
export function trapDetails(error: unknown, memories: Record<string, WebAssembly.Memory>) {
  const pages = Object.fromEntries(Object.entries(memories).map(([key, value]) =>
    [key, value.buffer.byteLength / 65536]));
  const reason = error instanceof Error ? error.stack ?? error.message : String(error);
  return { pages, reason: reason.slice(0, 6000) };
}

function retainWorker(): never {
  // The coordinator interprets an uncaught exception as a request to destroy
  // all registered workers. Do not return either: that would report `done`.
  const word = new Int32Array(new SharedArrayBuffer(4));
  for (;;) Atomics.wait(word, 0, 0);
}

export function guardGuestThread(
  imports: WebAssembly.Imports,
  start: ThreadStart,
  report: (error: unknown) => void,
  retain: () => never = retainWorker,
  observeOff?: (error: unknown) => void,
): ThreadStart {
  // Check the generated trampoline table, not the full module on every worker.
  const bridge = imports["vfs:host/bridge"];
  if (typeof bridge?.["[static]child-process.guest-drain"] !== "function") {
    if (!observeOff) return start;
    return (tid, arg) => {
      try { start(tid, arg); } catch (error) {
        try { observeOff(error); } catch { /* Never replace the original failure. */ }
        throw error;
      }
    };
  }
  return (tid, arg) => {
    try {
      start(tid, arg);
    } catch (error) {
      try {
        report(error);
      } catch {
        // Even a broken diagnostic channel is not evidence of quiescence.
      }
      retain();
    }
  };
}
