import type { GuestDrainEvent } from "./runtime_worker_protocol.ts";
import type { ExecutionOwner } from "../../lib/src/execution_owner.ts";
import {
  type ChildProcessBridgeOwner,
  isChildProcessMessage,
} from "../../lib/src/child_process_bridge.ts";
import {
  type HttpBridgeOwner,
  isHttpBridgeMessage,
} from "../../lib/src/http_bridge.ts";

export interface RuntimeHostCallbackOwner {
  interrupt?(sessionId: number): number | undefined;
  handle(message: unknown): Promise<unknown> | unknown;
  abort(reason?: unknown): void;
  settle(): Promise<void>;
  dispose(): Promise<void>;
}

export interface RuntimeHostCallbackOwnerOptions {
  signal: AbortSignal;
  sysroot(message: unknown): unknown;
  http: HttpBridgeOwner;
  child: ChildProcessBridgeOwner;
  executions?: ExecutionOwner;
  guest?: {
    generation: string;
    observeGuestDrain(event: GuestDrainEvent): boolean;
    unsafeGuestTrap(): void;
  };
  handleSynchronousMessage(message: unknown): unknown;
}

export function createRuntimeHostCallbackOwner(
  options: RuntimeHostCallbackOwnerOptions,
): RuntimeHostCallbackOwner {
  const controller = new AbortController();
  const active = new Set<Promise<unknown>>();
  let disposePromise: Promise<void> | undefined;

  const track = <T>(operation: Promise<T>): Promise<T> => {
    active.add(operation);
    void operation
      .catch(() => undefined)
      .finally(() => active.delete(operation));
    return operation;
  };

  const settle = async () => {
    const dependencies = [options.http.settle(), options.child.settle()];
    await Promise.allSettled([...active, ...dependencies]);
  };

  const abort = (
    reason: unknown = new DOMException("runtime disposed", "AbortError"),
  ) => {
    if (controller.signal.aborted) return;
    controller.abort(reason);
    options.http.abort(reason);
    options.child.abort(reason);
    options.executions?.dispose();
  };

  const abortFromSignal = () => abort(options.signal.reason);
  if (options.signal.aborted) {
    abort(options.signal.reason);
  } else {
    options.signal.addEventListener("abort", abortFromSignal, { once: true });
  }

  const handle = (message: unknown): Promise<unknown> | unknown => {
    controller.signal.throwIfAborted();
    const guest = options.guest;
    if (guest && typeof message === "object" && message !== null) {
      const { name, args } = message as {
        name?: string;
        args?: { tool: number; epoch: number; phase: number };
      };
      if (name === "guestTrap") {
        guest.unsafeGuestTrap();
        return 0;
      }
      if (name === "guestDrain") {
        const tool = args?.tool === 0 ? "llvm" : args?.tool === 1 ? "rustc" :
          args?.tool === 3 ? "cargo" : undefined;
        const phases = ["closing", "progress", "finished", "unsafe"] as const;
        if (!args || !tool || !Number.isInteger(args.epoch) || args.epoch < 1 ||
          args.epoch > 0x0fff_ffff || !Number.isInteger(args.phase) ||
          args.phase < 0 || args.phase >= phases.length) {
          guest.unsafeGuestTrap();
          return 0;
        }
        return Number(guest.observeGuestDrain({
          generation: guest.generation, tool, epoch: args.epoch, phase: phases[args.phase],
        }));
      }
    }
    const sysroot = options.sysroot(message);
    if (sysroot !== undefined) return sysroot;
    if (isHttpBridgeMessage(message)) {
      return track(options.http.handle(message));
    }
    if (isChildProcessMessage(message)) {
      return track(options.child.handle(message));
    }
    return options.handleSynchronousMessage(message);
  };

  const dispose = () => {
    if (!disposePromise) {
      disposePromise = (async () => {
        abort();
        const dependencies = Promise.allSettled([
          options.http.dispose(),
          options.child.dispose(),
        ]);
        await settle();
        await dependencies;
        options.signal.removeEventListener("abort", abortFromSignal);
      })();
    }
    return disposePromise;
  };

  const interrupt = (sessionId: number) => {
    const key = options.executions?.current(sessionId);
    if (key) options.executions!.cancel(key);
    // The shell's checked counter cannot issue MAX. Never send the legacy
    // wildcard interrupt if no invocation was active at the time of Ctrl+C.
    return key?.runId ?? (options.executions ? 0xffff_ffff : undefined);
  };
  return { handle, abort, settle, dispose, interrupt };
}
