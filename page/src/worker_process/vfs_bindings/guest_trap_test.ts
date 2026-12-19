import { guardGuestThread } from "./guest_trap.ts";

Deno.test("only lifecycle cores retain a trapped worker before coordinator teardown", () => {
  const trap = new WebAssembly.RuntimeError("out of bounds");
  const parked = new Error("parked");
  const events: string[] = [];
  const run = (tid: number, arg: number) => {
    events.push(`${tid}:${arg}`);
    if (arg === 1) throw trap;
  };
  for (const enabled of [false, true]) {
    const start = guardGuestThread(enabled ? {
      "vfs:host/bridge": { "[static]child-process.guest-drain": () => 1 },
    } : {}, run, () => {
      events.push("reported");
      throw new Error("transport failed");
    }, () => { throw parked; });
    start(42, 0);
    try {
      start(42, 1);
      throw new Error("trap returned to the pool");
    } catch (error) {
      if (error !== (enabled ? parked : trap)) throw error;
    }
  }
  if (events.join() !== "42:0,42:1,42:0,42:1,reported") throw new Error(events.join());
});
