import { validateSysrootChunkLength } from "./sysroot_protocol.ts";

// WASIFarm serializes strict JSON values using a binary codec with packed byte arrays.
// Keep this negotiation per request so old workers and hosts remain compatible.
const BASE64 = "base64-v1";
const MAX_CHUNK = 512 * 1024; // MAX_SYSROOT_ARCHIVE_READ_LEN in vfs-shell.
type Decoder = {
  fromBase64?: (
    s: string,
    options: { lastChunkHandling: "strict" },
  ) => Uint8Array;
};
type Encoder = { toBase64?: () => string };

export function sysrootReadArgs(chunk_len: number, enabled: boolean) {
  if (
    enabled && chunk_len <= MAX_CHUNK &&
    typeof (Uint8Array as Decoder).fromBase64 === "function"
  ) {
    return { chunk_len, chunk_encoding: BASE64 };
  }
  return { chunk_len };
}

export function encodeSysrootChunk(data: Uint8Array, requested: unknown) {
  const view = data as Uint8Array & Encoder;
  if (
    requested === BASE64 && data.length <= MAX_CHUNK &&
    typeof view.toBase64 === "function"
  ) {
    return { chunk: view.toBase64() };
  }
  return { chunk: Array.from(data) };
}

export function decodeSysrootChunk(
  chunk: unknown,
  args: { chunk_len: number; chunk_encoding?: string },
  legacy: (value: unknown) => Uint8Array,
): Uint8Array {
  if (typeof chunk !== "string") return legacy(chunk);
  const length = validateSysrootChunkLength(args.chunk_len);
  const api = Uint8Array as Decoder;
  if (
    args.chunk_encoding !== BASE64 || typeof api.fromBase64 !== "function" ||
    length > MAX_CHUNK || chunk.length !== Math.ceil(length / 3) * 4
  ) {
    throw new Error("invalid encoded sysroot chunk");
  }
  // The caller still validates the exact decoded byte count before writing Wasm memory.
  return api.fromBase64(chunk, { lastChunkHandling: "strict" });
}
