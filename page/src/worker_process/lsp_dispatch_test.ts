import { dispatchSpecialInput, routeTerminalWrite } from "./lsp_dispatch.ts";
import * as lspDispatch from "./lsp_dispatch.ts";
import {
  LSP_SESSION_ID,
  STDLIB_CACHE_SESSION_ID,
  VFS_SYNC_SESSION_ID,
} from "../lsp_protocol.ts";

const assert = (condition: unknown, message: string) => {
  if (!condition) throw new Error(message);
};

Deno.test("stdlib cache is installed as raw bytes in VFS-owned memory with acknowledgement", () => {
  const memory = new WebAssembly.Memory({ initial: 1 });
  const payload = new Uint8Array([0, 128, 255, 7]);
  let freed = false;
  const root = {
    allocBuf: () => 16,
    dispatch(_session: number, event: number, ptr: number, length: number) {
      assert(event === 11, "wrong binary cache event");
      assert(length === payload.length + 4, "wrong payload length");
      assert(
        new Uint8Array(memory.buffer, ptr + 4, payload.length).join() ===
          payload.join(),
        "cache bytes changed",
      );
      new DataView(memory.buffer).setUint32(ptr, 0, true);
    },
    freeBuf() {
      freed = true;
    },
  };
  assert(
    dispatchSpecialInput(root, memory, {
      sessionId: STDLIB_CACHE_SESSION_ID,
      data: payload,
    }),
    "cache input not handled",
  );
  assert(freed, "VFS buffer leaked");
});

Deno.test("unacknowledged cache installs fail and still free the VFS buffer", () => {
  const memory = new WebAssembly.Memory({ initial: 1 });
  let freed = false;
  let threw = false;
  try {
    dispatchSpecialInput(
      {
        allocBuf: () => 16,
        dispatch() {},
        freeBuf() {
          freed = true;
        },
      },
      memory,
      { sessionId: STDLIB_CACHE_SESSION_ID, data: new Uint8Array([1]) },
    );
  } catch {
    threw = true;
  }
  assert(
    threw && freed,
    "unacknowledged install was accepted or buffer leaked",
  );
});

Deno.test("signed LSP output routes away from terminal", () => {
  const calls: string[] = [];
  routeTerminalWrite(
    -1,
    [1, 2],
    () => calls.push("lsp"),
    () => calls.push("terminal"),
    () => calls.push("stderr"),
  );
  routeTerminalWrite(
    7,
    [3],
    () => calls.push("lsp"),
    () => calls.push("terminal"),
    () => calls.push("stderr"),
  );
  assert(calls.join(",") === "lsp,terminal", `wrong routing: ${calls}`);
});

Deno.test("spawned terminal writes reach LSP transport and preserve terminals", () => {
  const routeWasiTerminalWrite = (
    lspDispatch as unknown as {
      routeWasiTerminalWrite?: (
        args: { session_id: number; data: unknown },
        lsp: (message: { data: unknown }) => void,
        terminal: (sessionId: number, data: unknown) => void,
        analyzerConsole: (data: Uint8Array) => void,
      ) => void;
    }
  ).routeWasiTerminalWrite;
  assert(
    typeof routeWasiTerminalWrite === "function",
    "spawned terminal routing adapter is missing",
  );

  const calls: string[] = [];
  routeWasiTerminalWrite(
    { session_id: -1, data: [1, 2] },
    ({ data }) => calls.push(`lsp:${data}`),
    (sessionId, data) => calls.push(`terminal:${sessionId}:${data}`),
    () => calls.push("stderr"),
  );
  routeWasiTerminalWrite(
    { session_id: 7, data: [3] },
    ({ data }) => calls.push(`lsp:${data}`),
    (sessionId, data) => calls.push(`terminal:${sessionId}:${data}`),
    () => calls.push("stderr"),
  );

  assert(
    calls.join("|") === "lsp:1,2|terminal:7:3",
    `wrong spawned terminal routing: ${calls}`,
  );
});

Deno.test("analyzer stderr never reaches LSP or visible terminals on either path", () => {
  const log: string[] = [];
  const other: string[] = [];
  const lsp = () => other.push("protocol");
  const terminal = (id: number) => other.push(`terminal:${id}`);
  const receive = (data: Uint8Array) =>
    log.push(new TextDecoder().decode(data));
  const data = new TextEncoder().encode("same text");
  routeTerminalWrite(-2, data, lsp, terminal, receive);
  lspDispatch.routeWasiTerminalWrite(
    { session_id: 0xffff_fffe, data: Array.from(data) },
    lsp,
    terminal,
    receive,
  );
  routeTerminalWrite(0, data, lsp, terminal, receive);
  routeTerminalWrite(-1, data, lsp, terminal, receive);
  assert(other.join() === "terminal:0,protocol", `wrong destination: ${other}`);
  assert(log.join() === "same text,same text", `wrong stderr: ${log}`);
});

Deno.test("analyzer console decodes split UTF-8 and isolates runtime generations", () => {
  const log: string[] = [];
  const first = lspDispatch.createAnalyzerConsole((s) => log.push(s));
  const second = lspDispatch.createAnalyzerConsole((s) => log.push(s));
  const bytes = new TextEncoder().encode("解析\n");
  first(bytes.slice(0, 1));
  second(new TextEncoder().encode("new\n"));
  first(bytes.slice(1));
  assert(
    log.join() === "[rust-analyzer] new,[rust-analyzer] 解析",
    `wrong log: ${log}`,
  );
});

Deno.test("special input copies, dispatches, and frees synchronously", () => {
  const memory = new WebAssembly.Memory({ initial: 1 });
  const calls: string[] = [];
  const root = {
    allocBuf(length: number) {
      calls.push(`alloc:${length}`);
      return 16;
    },
    dispatch(session: number, event: number, ptr: number, length: number) {
      calls.push(`dispatch:${session}:${event}:${ptr}:${length}`);
      assert(
        new Uint8Array(memory.buffer, ptr, length)[0] === 65,
        "bytes not copied",
      );
    },
    freeBuf(ptr: number, length: number) {
      calls.push(`free:${ptr}:${length}`);
    },
  };
  assert(
    dispatchSpecialInput(root, memory, {
      sessionId: LSP_SESSION_ID,
      data: [65],
    }),
    "not handled",
  );
  assert(
    calls.join("|") === `alloc:1|dispatch:${LSP_SESSION_ID}:6:16:1|free:16:1`,
    "wrong order",
  );
});

Deno.test("VFS input uses event 7 and ordinary terminal input is not handled", () => {
  const memory = new WebAssembly.Memory({ initial: 1 });
  let event = -1;
  const root = {
    allocBuf() {
      return 0;
    },
    dispatch(_session: number, value: number) {
      event = value;
    },
    freeBuf() {},
  };
  assert(
    dispatchSpecialInput(root, memory, {
      sessionId: VFS_SYNC_SESSION_ID,
      data: "{}",
    }),
    "VFS not handled",
  );
  assert(event === 7, `expected event 7, got ${event}`);
  assert(
    !dispatchSpecialInput(root, memory, { sessionId: 3, data: "x" }),
    "terminal was consumed",
  );
});

Deno.test("dispatch failure still frees and propagates", () => {
  const memory = new WebAssembly.Memory({ initial: 1 });
  let freed = false;
  const root = {
    allocBuf() {
      return 0;
    },
    dispatch() {
      throw new Error("dispatch failed");
    },
    freeBuf() {
      freed = true;
    },
  };
  let threw = false;
  try {
    dispatchSpecialInput(root, memory, {
      sessionId: VFS_SYNC_SESSION_ID,
      data: "{}",
    });
  } catch {
    threw = true;
  }
  assert(threw && freed, "failure was swallowed or leaked buffer");
});

Deno.test("worker terminal forwarding observes rejected channel calls", async () => {
  const source = await Deno.readTextFile(
    new URL("./util_cmd.ts", import.meta.url),
  );
  assert(
    source.includes(
      "observeAsyncFailure(lsp({ data: data as any }), console.error)",
    ),
    "LSP forwarding rejection is not observed",
  );
  assert(
    /observeAsyncFailure\(\s*terminal\(\{\s*sessionId,\s*data: data as any\s*\}\),\s*console\.error,?\s*\)/
      .test(
        source,
      ),
    "terminal forwarding rejection is not observed",
  );
});
