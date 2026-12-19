// Keep WVL's generated entry byte-identical. Its first spawn message carries
// a structured clone of the utility's farm ref, including the generation alarm.
import { bindThreadAlarm } from "../vfs_bindings/inst.ts";
import "../vfs_bindings/thread_spawn.ts";

// Hosted comparison: retain the Wasm caller beyond Rust's panic machinery.
// This affects stack formatting on exceptions only, for both arms.
(Error as ErrorConstructor & { stackTraceLimit: number }).stackTraceLimit = 48;

// A second message listener is too late: the original handler can instantiate
// and enter a non-returning Wasm thread before another listener runs.
const spawn = globalThis.onmessage!;
globalThis.onmessage = function (event: MessageEvent) {
  const alarm = event.data?.sl_object?.wasi_farm_refs_object?.[0]?.guestAlarm;
  if (alarm) bindThreadAlarm(alarm);
  return spawn.call(this, event);
};
