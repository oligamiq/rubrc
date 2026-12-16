import assert from "node:assert/strict";
import {
  allocateMemories,
  canRetrySingle,
  memoryRequest,
  MultiStartupError,
  probeMultiMemory,
  selectMemory,
} from "./wasm_memory.ts";

Deno.test("query override is exact, unique, and leaves the URL intact", () => {
  for (
    const query of [
      "",
      "?memory",
      "?memory=other",
      "?memory=auto",
      "?memory=MULTI",
      "?memory=single&memory=single",
      "?memory=multi&memory=single",
    ]
  ) {
    assert.equal(memoryRequest(query), "auto");
  }
  const url = new URL("https://example.org/?foo=ok&memory=single#hash");
  assert.equal(memoryRequest(url.search), "single");
  assert.equal(url.href, "https://example.org/?foo=ok&memory=single#hash");
  assert.equal(memoryRequest("?memory=multi"), "multi");
});

Deno.test("probe exercises all six shared memories, single never probes", () => {
  assert.equal(probeMultiMemory(6), true);
  assert.equal(probeMultiMemory(1), false);
  assert.equal(
    selectMemory("single", 6, () => {
      throw Error("unexpected probe");
    }).mode,
    "single",
  );
  assert.equal(selectMemory("auto", 6, () => true).mode, "multi");
  assert.deepEqual(selectMemory("auto", 6, () => false), { mode: "single" });
  assert.match(selectMemory("multi", 6, () => false).warning!, /unsupported/);
  assert.match(selectMemory("multi", 0).warning!, /unavailable/);
});

Deno.test("import validation prevents loading wrong cached module, allocates by name", () => {
  const module = new WebAssembly.Module(
    Uint8Array.of(
      0,
      97,
      115,
      109,
      1,
      0,
      0,
      0,
      2,
      16,
      1,
      3,
      101,
      110,
      118,
      6,
      109,
      101,
      109,
      111,
      114,
      121,
      2,
      3,
      1,
      4,
    ),
  );
  const memory = { initial: 1, maximum: 4, shared: true };
  const map = allocateMemories(module, { memory });
  assert(map.memory.buffer instanceof SharedArrayBuffer);
  assert.throws(() => allocateMemories(module, { memory, memory_1: memory }));
  assert.throws(() => allocateMemories(module, { memory_1: memory }));
});

Deno.test("retry requires clean disposal, original multi failure and no previous retry", () => {
  const error = new MultiStartupError("link");
  assert(canRetrySingle(error, "disposed", false));
  assert(!canRetrySingle(error, "reload-required", false));
  assert(!canRetrySingle(error, "disposed", true));
  for (
    const other of [
      new DOMException("cancel", "AbortError"),
      new Error("common failure"),
      new AggregateError([error]),
    ]
  ) {
    assert(!canRetrySingle(other, "disposed", false));
  }
});
