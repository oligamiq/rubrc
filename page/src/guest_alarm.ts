// One shared view per lifecycle-enabled generation. Not part of Wasm memory.
// Word 0 is a doorbell, unused LSP slot 3 a sticky failure bit. 1 + tool holds
// the epoch/phase of a synchronous handoff that has no other live watchdog.
export type GuestAlarm = Int32Array<SharedArrayBuffer>;
export const createGuestAlarm = (): GuestAlarm =>
  new Int32Array(new SharedArrayBuffer(5 * 4));
const tools = [0, 1, 3];

function ring(view: GuestAlarm) {
  Atomics.add(view, 0, 1);
  Atomics.notify(view, 0);
}

export function failGuestAlarm(view?: GuestAlarm) {
  if (!view) return;
  Atomics.store(view, 3, 1);
  ring(view);
}

export function failedGuestAlarm(view: GuestAlarm) {
  return Atomics.load(view, 3) !== 0;
}

export function pendingGuestAlarm(view: GuestAlarm) {
  return tools.some((tool) => Atomics.load(view, tool + 1) !== 0) ||
    failedGuestAlarm(view);
}

// The slot serializes Closing and Finished for a tool. Progress can be
// concurrent, but the normal drain timer remains armed through those RPCs.
export function beginGuestReport(
  view: GuestAlarm,
  tool: number,
  epoch: number,
  phase: number,
) {
  if (
    !tools.includes(tool) || epoch < 1 || epoch > 0x0fff_ffff || phase === 3
  ) {
    failGuestAlarm(view);
    return;
  }
  if (phase !== 0 && phase !== 2) return;
  if (
    Atomics.compareExchange(view, tool + 1, 0, (epoch << 2) | (phase + 1)) !== 0
  ) {
    failGuestAlarm(view);
  }
  ring(view);
}

export function endGuestReport(
  view: GuestAlarm,
  tool: number,
  phase: number,
  accepted: boolean,
) {
  if (!accepted) failGuestAlarm(view);
  if ((phase === 0 || phase === 2) && tools.includes(tool)) {
    Atomics.store(view, tool + 1, 0);
    ring(view);
  }
  return accepted && !failedGuestAlarm(view);
}

type Schedule = (callback: () => void) => () => void;

// Native waitAsync only: the shim's fallback would pin an extra Worker.
// Capture the sequence before inspecting the slots so no wake is lost.
export function watchGuestAlarm(
  view: GuestAlarm,
  unsafe: () => void,
  schedule: Schedule,
) {
  const timers = new Map<number, { token: number; cancel(): void }>();
  let stopped = false;
  const stop = () => {
    stopped = true;
    for (const timer of timers.values()) timer.cancel();
    timers.clear();
    ring(view);
  };
  async function listen() {
    while (!stopped) {
      const seq = Atomics.load(view, 0);
      if (failedGuestAlarm(view)) return unsafe();
      for (const tool of tools) {
        const token = Atomics.load(view, tool + 1);
        const old = timers.get(tool);
        if (old?.token === token) continue;
        old?.cancel();
        timers.delete(tool);
        if (token === 0) continue;
        const cancel = schedule(() => {
          if (!stopped && Atomics.load(view, tool + 1) === token) unsafe();
        });
        timers.set(tool, { token, cancel });
      }
      const wait = Atomics.waitAsync(view, 0, seq);
      if (wait.async) await wait.value;
    }
  }
  void listen().catch(() => {
    if (!stopped) unsafe();
  });
  return stop;
}
