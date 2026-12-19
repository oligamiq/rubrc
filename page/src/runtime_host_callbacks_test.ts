import { Directory } from "@bjorn3/browser_wasi_shim";
import {
  type ChildProcessBridgeOwner,
  createChildProcessBridgeOwner,
} from "../../lib/src/child_process_bridge.ts";
import {
  createHttpBridgeOwner,
  type HttpBridgeOwner,
} from "../../lib/src/http_bridge.ts";
import { createRuntimeHostCallbackOwner } from "./runtime_host_callbacks.ts";
import { createChildProcessImports } from "./worker_process/vfs_bindings/child_process_import.ts";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const assertEquals = (actual: unknown, expected: unknown, message: string) => {
  if (actual !== expected) {
    throw new Error(
      `${message}: expected ${String(expected)}, got ${String(actual)}`,
    );
  }
};

function idleHttpOwner(): HttpBridgeOwner {
  return {
    handle: (() => Promise.resolve({})) as unknown as HttpBridgeOwner["handle"],
    abort: () => {},
    settle: () => Promise.resolve(),
    dispose: () => Promise.resolve(),
  };
}

function idleChildOwner(): ChildProcessBridgeOwner {
  return {
    handle: (() => Promise.resolve({})) as unknown as ChildProcessBridgeOwner[
      "handle"
    ],
    abort: () => {},
    settle: () => Promise.resolve(),
    dispose: () => Promise.resolve(),
  };
}

function realDependencies(fetchImpl: typeof fetch = fetch) {
  return {
    http: createHttpBridgeOwner(fetchImpl),
    child: createChildProcessBridgeOwner({
      getWasiRef: () => ({}),
      workerUrl: new URL(
        "./worker_process/vfs_bindings/child_process_worker.ts",
        import.meta.url,
      ),
      filesystemRoot: new Directory(new Map()),
      uploadTimeoutMs: 30_000,
      executionTimeoutMs: 120_000,
      createWorker: () => {
        throw new Error("unexpected child Worker creation");
      },
    }),
  };
}

Deno.test("guest drain is generation-bound, synchronous and fails closed", () => {
  const seen: unknown[] = [];
  const owner = createRuntimeHostCallbackOwner({
    signal: new AbortController().signal,
    http: idleHttpOwner(), child: idleChildOwner(),
    sysroot: () => undefined,
    handleSynchronousMessage: () => { throw new Error("unexpected fallback"); },
    guest: {
      generation: "current",
      observeGuestDrain(event) { seen.push(event); return seen.length === 1; },
      unsafeGuestTrap() { seen.push("trap"); },
    },
  });
  const bridge = createChildProcessImports({}, (_, message) => owner.handle(message));
  assertEquals(bridge.guestDrain(3, 11, 0), 1, "closing was rejected");
  assertEquals(JSON.stringify(seen[0]), JSON.stringify({ generation: "current", tool: "cargo", epoch: 11, phase: "closing" }), "wrong generation");
  assertEquals(bridge.guestDrain(3, 11, 2), 0, "unsafe finish was accepted");
  assertEquals(seen[2], "trap", "unconfirmed finish did not retain the farm");
  assertEquals(bridge.guestDrain(2, 11, 0), 0, "LSP was accepted");
  assertEquals(seen[3], "trap", "invalid event was ignored");
  assertEquals(owner.handle({ name: "guestTrap" }), 0, "trap was accepted");
  assertEquals(seen[4], "trap", "trap not propagated");
});

Deno.test("a missing finish acknowledgement retains the farm even after the host recorded completion", () => {
  for (const response of [0, undefined, true, new Error("reply lost"), 1]) {
    const events: string[] = [];
    let retained = false;
    const owner = createRuntimeHostCallbackOwner({
      signal: new AbortController().signal,
      http: idleHttpOwner(), child: idleChildOwner(),
      sysroot: () => undefined,
      handleSynchronousMessage: () => { throw new Error("unexpected fallback"); },
      guest: {
        generation: "current",
        observeGuestDrain(event) { events.push(event.phase); return true; },
        unsafeGuestTrap() { retained = true; events.push("retained"); },
      },
    });
    const bridge = createChildProcessImports({}, (_, message) => {
      const ack = owner.handle(message);
      if ((message as { args?: { phase: number } }).args?.phase !== 2) return ack;
      if (response instanceof Error) throw response;
      return response;
    });
    assertEquals(bridge.guestDrain(0, 8, 0), 1, "closing failed");
    assertEquals(bridge.guestDrain(0, 8, 1), 1, "progress failed");
    assertEquals(bridge.guestDrain(0, 8, 2), response === 1 ? 1 : 0, "wrong finish reply");
    assertEquals(retained, response !== 1, "finish delivery and Rust release diverged");
    assertEquals(events.join(), response === 1 ? "closing,progress,finished" :
      "closing,progress,finished,retained", "unexpected host calls");
  }
});

Deno.test("broken retention transport still refuses guest release without retrying", () => {
  const calls: string[] = [];
  const bridge = createChildProcessImports({}, (_, message) => {
    calls.push((message as { name: string }).name);
    throw new Error("disconnected");
  });
  assertEquals(bridge.guestDrain(1, 4, 2), 0, "unconfirmed release");
  assertEquals(calls.join(), "guestDrain,guestTrap", "expected one fallback");
});

Deno.test("runtime host owner keeps sysroot and app callbacks synchronous", () => {
  const sysrootResponse = { has_archive: true, data_len: 4 };
  const synchronousResponse = { terminal: "written" };
  const owner = createRuntimeHostCallbackOwner({
    signal: new AbortController().signal,
    sysroot: (message) =>
      (message as { name?: string }).name === "sysrootArchiveGetMeta"
        ? sysrootResponse
        : undefined,
    http: idleHttpOwner(),
    child: idleChildOwner(),
    handleSynchronousMessage: () => synchronousResponse,
  });

  assertEquals(
    owner.handle({ name: "sysrootArchiveGetMeta", args: {} }),
    sysrootResponse,
    "sysroot callback result",
  );
  assertEquals(
    owner.handle({ name: "terminalWrite", args: { data: [] } }),
    synchronousResponse,
    "synchronous app callback result",
  );
});

Deno.test("runtime host owner rejects active and future dispatch after generation abort", async () => {
  const generation = new AbortController();
  const reason = new DOMException("generation replaced", "AbortError");
  let httpCalls = 0;
  let rejectHttp!: (reason: unknown) => void;
  const http: HttpBridgeOwner = {
    handle: () => {
      httpCalls++;
      return new Promise<never>((_resolve, reject) => (rejectHttp = reject));
    },
    abort: (abortReason) => rejectHttp?.(abortReason),
    settle: () => Promise.resolve(),
    dispose: () => Promise.resolve(),
  };
  const owner = createRuntimeHostCallbackOwner({
    signal: generation.signal,
    sysroot: () => undefined,
    http,
    child: idleChildOwner(),
    handleSynchronousMessage: () => {
      throw new Error("unexpected synchronous dispatch");
    },
  });
  const callback = owner.handle({
    name: "httpRequestStart",
    args: { method: [], url: [], headers: [], body: [] },
  });
  assert(callback instanceof Promise, "HTTP callback was not asynchronous");
  void callback.catch(() => undefined);

  generation.abort(reason);
  await owner.settle();

  let activeRejected = false;
  try {
    await callback;
  } catch (error) {
    activeRejected = true;
    assert(
      error === reason,
      "active callback lost the generation abort reason",
    );
  }
  assert(activeRejected, "active callback resolved after generation abort");
  try {
    owner.handle({
      name: "httpRequestStart",
      args: { method: [], url: [], headers: [], body: [] },
    });
  } catch (error) {
    assert(
      error === reason,
      "future callback lost the generation abort reason",
    );
    assertEquals(
      httpCalls,
      1,
      "aborted generation dispatched another callback",
    );
    return;
  }
  throw new Error("aborted generation accepted another callback");
});

Deno.test("runtime host owner removes settled callbacks from tracking", async () => {
  let observations = 0;
  const operation = Promise.resolve({
    request_id: 1,
    status: 200,
    headers_len: 0,
    body_len: 0,
    error_len: 0,
  });
  const originalThen = operation.then.bind(operation);
  operation.then = ((...args: Parameters<typeof operation.then>) => {
    observations++;
    return originalThen(...args);
  }) as typeof operation.then;
  const http: HttpBridgeOwner = {
    handle: (() => operation) as unknown as HttpBridgeOwner["handle"],
    abort: () => {},
    settle: () => Promise.resolve(),
    dispose: () => Promise.resolve(),
  };
  const owner = createRuntimeHostCallbackOwner({
    signal: new AbortController().signal,
    sysroot: () => undefined,
    http,
    child: idleChildOwner(),
    handleSynchronousMessage: () => undefined,
  });

  owner.handle({
    name: "httpRequestStart",
    args: { method: [], url: [], headers: [], body: [] },
  });
  await Promise.resolve();
  await Promise.resolve();
  const observationsAfterSettlement = observations;
  await owner.settle();

  assertEquals(
    observations,
    observationsAfterSettlement,
    "settled callback remained in the tracked set",
  );
});

Deno.test("runtime host owner rejects before first dispatch and disposes once", async () => {
  const generation = new AbortController();
  const reason = { generation: "stale" };
  let fetchCalls = 0;
  const dependencies = realDependencies(() => {
    fetchCalls++;
    return Promise.resolve(new Response());
  });
  generation.abort(reason);
  const owner = createRuntimeHostCallbackOwner({
    signal: generation.signal,
    sysroot: () => undefined,
    ...dependencies,
    handleSynchronousMessage: () => undefined,
  });

  let rejectedWith: unknown;
  try {
    owner.handle({
      name: "httpRequestStart",
      args: { method: [], url: [], headers: [], body: [] },
    });
  } catch (error) {
    rejectedWith = error;
  }
  assert(rejectedWith === reason, "pre-start abort reason identity changed");
  assertEquals(fetchCalls, 0, "pre-start abort reached Fetch");

  const firstDispose = owner.dispose();
  const secondDispose = owner.dispose();
  assert(firstDispose === secondDispose, "runtime disposal Promise changed");
  await firstDispose;
});

for (const outcome of ["resolve", "reject"] as const) {
  Deno.test(`runtime owner settles an HTTP ${outcome} concurrent with disposal`, async () => {
    let resolveFetch!: (response: Response) => void;
    let rejectFetch!: (reason: unknown) => void;
    let seenSignal: AbortSignal | undefined;
    const dependencies = realDependencies((_input, init) => {
      seenSignal = init?.signal ?? undefined;
      return new Promise<Response>((resolve, reject) => {
        resolveFetch = resolve;
        rejectFetch = reject;
      });
    });
    const owner = createRuntimeHostCallbackOwner({
      signal: new AbortController().signal,
      sysroot: () => undefined,
      ...dependencies,
      handleSynchronousMessage: () => undefined,
    });
    const pending = owner.handle({
      name: "httpRequestStart",
      args: {
        method: Array.from(new TextEncoder().encode("GET")),
        url: Array.from(new TextEncoder().encode("https://example.test")),
        headers: [],
        body: [],
      },
    });
    assert(pending instanceof Promise, "runtime HTTP callback was synchronous");
    void pending.catch(() => undefined);
    const disposing = owner.dispose();
    const disposalReason = seenSignal?.reason;

    if (outcome === "resolve") {
      resolveFetch(new Response(new Uint8Array([1])));
    } else {
      rejectFetch(new Error("network failed during runtime disposal"));
    }
    await disposing;

    let rejectedWith: unknown;
    try {
      await pending;
    } catch (error) {
      rejectedWith = error;
    }
    assert(
      rejectedWith === disposalReason,
      `${outcome} concurrent with runtime disposal changed the reason`,
    );
  });
}

Deno.test("runtime owner observes dependency disposal rejection", async () => {
  const dependencyError = new Error("dependency disposal failed");
  let disposeCalls = 0;
  let unhandled = 0;
  const onUnhandled = (event: PromiseRejectionEvent) => {
    unhandled++;
    event.preventDefault();
  };
  globalThis.addEventListener("unhandledrejection", onUnhandled);
  try {
    const http: HttpBridgeOwner = {
      ...idleHttpOwner(),
      dispose: () => {
        disposeCalls++;
        return Promise.reject(dependencyError);
      },
    };
    const owner = createRuntimeHostCallbackOwner({
      signal: new AbortController().signal,
      sysroot: () => undefined,
      http,
      child: idleChildOwner(),
      handleSynchronousMessage: () => undefined,
    });

    await owner.dispose();
    await new Promise((resolve) => setTimeout(resolve, 0));

    assertEquals(disposeCalls, 1, "dependency disposal call count");
    assertEquals(unhandled, 0, "dependency rejection was unhandled");
  } finally {
    globalThis.removeEventListener("unhandledrejection", onUnhandled);
  }
});

Deno.test("runtime host owner preserves a synchronous app delegate throw", async () => {
  const thrown = { app: "failed" };
  const dependencies = realDependencies(() => Promise.resolve(new Response()));
  const owner = createRuntimeHostCallbackOwner({
    signal: new AbortController().signal,
    sysroot: () => undefined,
    ...dependencies,
    handleSynchronousMessage: () => {
      throw thrown;
    },
  });

  let caught: unknown;
  try {
    owner.handle({ name: "terminalWrite", args: { data: [] } });
  } catch (error) {
    caught = error;
  }
  assert(caught === thrown, "synchronous delegate throw was changed");
  await owner.dispose();
});

import { ExecutionOwner } from "../../lib/src/execution_owner.ts";
Deno.test("an interrupt synchronously settles disposable stages but never aborts the runtime", async () => {
  const executions = new ExecutionOwner("g");
  const one = executions.begin(1, 1);
  const two = executions.begin(2, 2);
  const stopped: number[] = [];
  executions.register(one, () => stopped.push(1));
  executions.register(two, () => stopped.push(2));
  const owner = createRuntimeHostCallbackOwner({
    signal: new AbortController().signal,
    executions,
    sysroot: () => undefined,
    http: idleHttpOwner(),
    child: idleChildOwner(),
    handleSynchronousMessage: () => 42,
  });
  assertEquals(
    owner.interrupt?.(3),
    0xffff_ffff,
    "idle interrupt could race the next command",
  );
  assertEquals(owner.interrupt?.(1), 1, "interrupt lost run id");
  assertEquals(owner.interrupt?.(1), 1, "duplicate lost run id");
  assertEquals(stopped.join(","), "1", "other session stopped");
  assertEquals(owner.handle({}), 42, "host was aborted");
  await owner.dispose();
  assertEquals(stopped.join(","), "1,2", "disposal leaked a stage");
});
