export type MemoryMode = "single" | "multi";
export type MemoryRequest = MemoryMode | "auto";
export type MemorySelection = { mode: MemoryMode; warning?: string };
export type CoreAsset = {
  file: string;
  memories: Record<string, WebAssembly.MemoryDescriptor>;
};

export function memoryRequest(search: string): MemoryRequest {
  const values = new URLSearchParams(search).getAll("memory");
  const value = values[0];
  return values.length === 1 && (value === "single" || value === "multi")
    ? value
    : "auto";
}

// (module (memory 1 1 shared) ... (func (export "size") (result i32)
//   memory.size <last>)). Exercise the index, not just the feature flag.
export function probeMultiMemory(count: number): boolean {
  if (!Number.isInteger(count) || count < 2 || count > 32) return false;
  try {
    const bytes = Uint8Array.of(
      0,
      97,
      115,
      109,
      1,
      0,
      0,
      0,
      1,
      5,
      1,
      96,
      0,
      1,
      127,
      3,
      2,
      1,
      0,
      5,
      1 + 3 * count,
      count,
      ...Array(count).fill([3, 1, 1]).flat(),
      7,
      8,
      1,
      4,
      115,
      105,
      122,
      101,
      0,
      0,
      10,
      6,
      1,
      4,
      0,
      63,
      count - 1,
      11,
    );
    const instance = new WebAssembly.Instance(new WebAssembly.Module(bytes));
    return (instance.exports.size as () => number)() === 1;
  } catch {
    return false;
  }
}

export function selectMemory(
  request: MemoryRequest,
  count: number,
  probe = probeMultiMemory,
): MemorySelection {
  if (request === "single") return { mode: "single" };
  if (count > 1 && probe(count)) return { mode: "multi" };
  if (request === "auto") return { mode: "single" };
  return {
    mode: "single",
    warning: count
      ? "multi-memory unsupported"
      : "multi-memory unavailable in this build",
  };
}

export function allocateMemories(
  module: WebAssembly.Module,
  descriptors: CoreAsset["memories"],
) {
  const imports = WebAssembly.Module.imports(module).filter((i) =>
    i.kind === "memory"
  );
  const names = new Set(imports.map((i) => i.name));
  if (
    !names.has("memory") || names.size !== imports.length ||
    names.size !== Object.keys(descriptors).length ||
    imports.some((i) =>
      i.module !== "env" || !Object.hasOwn(descriptors, i.name) ||
      !descriptors[i.name].shared
    )
  ) {
    throw new Error("VFS memory imports do not match selected core");
  }
  return Object.fromEntries(
    imports.map((
      { name },
    ) => [name, new WebAssembly.Memory(descriptors[name])]),
  );
}

export class MultiStartupError extends Error {}

export function canRetrySingle(
  error: unknown,
  phase: string,
  retried: boolean,
): error is MultiStartupError {
  return error instanceof MultiStartupError && phase === "disposed" && !retried;
}
