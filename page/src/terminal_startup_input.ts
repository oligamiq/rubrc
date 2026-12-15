// Only delay submission to the shared compiler during startup. Keep the
// terminal's normal input/echo path, including key mappings, intact afterwards.
export function startupInput(
  forward: (data: string) => void,
  waitForCompiler: () => Promise<void>,
  report: (error: unknown) => void,
) {
  let line = "";
  let pending: string[] = [];
  let disposed = false;
  let ready = false;
  let failure: { error: unknown } | undefined;
  const reset = () => {
    line = "";
    pending = [];
  };
  void waitForCompiler().then(() => {
    if (disposed) return;
    ready = true;
    const queued = pending;
    reset();
    for (const data of queued) forward(data);
  }, (error) => {
    if (disposed) return;
    failure = { error };
    if (pending.length) report(error);
    reset();
  });

  function send(data: string) {
    if (disposed) return;
    if (ready) return forward(data);
    if (data === "\x03") {
      reset();
      return forward(data);
    }
    if (pending.length) {
      pending.push(data);
      return;
    }
    // Track simple input only. History, completion and cursor edits can
    // change the command in the shell, so defer their Enter conservatively.
    for (let i = 0; i < data.length; i++) {
      const c = data[i];
      if (c !== "\r" && c !== "\n") {
        line += c;
        continue;
      }
      const compiler = /\b(cargo|rustc)\b|[\x00-\x1f\x7f]/.test(line) &&
        !/^\s*cargo +(?:--version|-V) *$/.test(line);
      line = "";
      if (compiler) {
        if (i) forward(data.slice(0, i));
        if (failure) return report(failure.error);
        pending.push(data.slice(i));
        return;
      }
    }
    forward(data);
  }
  return {
    send,
    dispose() {
      disposed = true;
      reset();
    },
  };
}
