type ThreadStart = (tid: number, arg: number) => void;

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
): ThreadStart {
  // Check the generated trampoline table, not the full module on every worker.
  const bridge = imports["vfs:host/bridge"];
  if (typeof bridge?.["[static]child-process.guest-drain"] !== "function") return start;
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
