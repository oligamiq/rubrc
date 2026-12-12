import {
  decodeSysrootChunk,
  encodeSysrootChunk,
  sysrootReadArgs,
} from "./sysroot_wire.ts";
import { validateExactSysrootChunk } from "./sysroot_protocol.ts";
import {
  createSysrootArchiveCallbackAdapter,
  SysrootArchiveStore,
} from "./sysroot_archive_store.ts";

function check(value: unknown, msg: string): asserts value {
  if (!value) throw new Error(msg);
}
function mustThrow(fn: () => unknown) {
  try {
    fn();
  } catch {
    return;
  }
  throw new Error("bad reply accepted");
}
function legacy(value: unknown) {
  check(Array.isArray(value), "expected a legacy array");
  return new Uint8Array(value);
}
Deno.test("negotiated wire preserves exact subviews through synchronous JSON", () => {
  for (const size of [0, 1, 2, 3, 255, 256, 65534, 65535, 65536, 524288]) {
    const storage = Uint8Array.from(
      { length: size + 10 },
      (_, i) => (i * 153 + 17) & 255,
    );
    const data = storage.subarray(4, 4 + size);
    const args = sysrootReadArgs(size, true);
    const reply = JSON.parse(
      JSON.stringify(encodeSysrootChunk(data, args.chunk_encoding)),
    );
    check(typeof reply.chunk === "string", "requested Base64 not used");
    const result = validateExactSysrootChunk(
      decodeSysrootChunk(reply.chunk, args, legacy),
      size,
    );
    check(
      result.every((byte, i) => byte === data[i]),
      `wrong bytes for size ${size}`,
    );
  }
});
Deno.test("default off, older host, unknown encoding and unsupported lengths keep legacy wire", () => {
  const bytes = new Uint8Array([0, 255]);
  const off = sysrootReadArgs(2, false);
  check(
    JSON.stringify(off) === '{"chunk_len":2}',
    "request changed by default",
  );
  for (const tag of [off.chunk_encoding, "unexpected", undefined]) {
    const reply = encodeSysrootChunk(bytes, tag);
    check(Array.isArray(reply.chunk), "legacy response changed");
    check(
      decodeSysrootChunk(reply.chunk, sysrootReadArgs(2, true), legacy).join(
        ",",
      ) === "0,255",
      "legacy decode failed",
    );
  }
  check(
    !sysrootReadArgs(524289, true).chunk_encoding,
    "oversize request negotiated",
  );
  check(
    Array.isArray(
      encodeSysrootChunk(new Uint8Array(524289), "base64-v1").chunk,
    ),
    "oversize response encoded",
  );
  const noEncoder = Object.defineProperty(bytes, "toBase64", {
    value: undefined,
  });
  check(
    Array.isArray(encodeSysrootChunk(noEncoder, "base64-v1").chunk),
    "unsupported host did not fall back",
  );
});
Deno.test("reject truncated, oversized, invalid and unsolicited encoded replies before memory write", () => {
  const args = sysrootReadArgs(1, true);
  for (
    const input of [
      "",
      "AA",
      "AQ===",
      "AQ==AQ==",
      "!!!!",
      "AB==",
      "AQI=",
      "AQID",
    ]
  ) {
    mustThrow(() =>
      validateExactSysrootChunk(decodeSysrootChunk(input, args, legacy), 1)
    );
  }
  mustThrow(() =>
    decodeSysrootChunk("AQ==", sysrootReadArgs(1, false), legacy)
  );
  mustThrow(() =>
    decodeSysrootChunk(
      "AQ==",
      { chunk_len: -1, chunk_encoding: "base64-v1" },
      legacy,
    )
  );
});
Deno.test("one cursor advance per encoded read, final progress exactly once, overread rejected", async () => {
  const source = Uint8Array.from({ length: 65539 }, (_, i) => i & 255);
  const store = new SysrootArchiveStore({
    loadBytes: async () => source,
    maintainRustSrcCache: () => {},
  });
  const events: string[] = [];
  store.subscribe((p) => events.push(`${p.state}:${p.loaded}`));
  try {
    await store.prefetch(["rust-src"], new AbortController().signal);
    const handler = createSysrootArchiveCallbackAdapter(store);
    handler({ name: "sysrootStartFetch", args: { triple: "rust-src" } });
    const read = (size: number) => {
      const args = sysrootReadArgs(size, true);
      const reply = handler({ name: "sysrootReadArchiveChunk", args }) as {
        chunk: string;
      };
      check(typeof reply.chunk === "string", "unexpected response");
      return validateExactSysrootChunk(
        decodeSysrootChunk(reply.chunk, args, legacy),
        size,
      );
    };
    const first = read(65536);
    mustThrow(() => read(4));
    const last = read(3);
    check(
      first.every((b, i) => b === source[i]) && last.join(",") === "0,1,2",
      "incorrect cursor",
    );
    check(
      events.slice(2).join(",") === "reading:0,reading:65536,complete:65539",
      "unexpected progress",
    );
    mustThrow(() => read(1));
  } finally {
    store.dispose();
  }
});
