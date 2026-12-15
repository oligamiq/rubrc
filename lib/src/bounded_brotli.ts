// For the VFS-only experiment. brotli-dec-wasm 2.3.0's buf getter copies
// into an independent Uint8Array. Keep a real decoder test for that contract.
interface Decoder {
  decompress(input: Uint8Array, size: number): {
    readonly buf: Uint8Array;
    readonly code: number;
    readonly input_offset: number;
    free(): void;
  };
  free(): void;
}

export function boundedBrotli(decoder: Decoder, codes: {
  ResultSuccess: number;
  NeedsMoreInput: number;
  NeedsMoreOutput: number;
}) {
  let complete = false;
  let released = false;
  function dispose() {
    if (released) return;
    released = true;
    decoder.free();
  }
  const stream = new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      try {
        if (released) throw new Error("Brotli decoder already released");
        if (!chunk.byteLength) return;
        if (complete) throw new Error("trailing Brotli input");
        let offset = 0;
        for (;;) {
          const input = chunk.subarray(offset);
          const result = decoder.decompress(input, 1024 * 1024);
          try {
            const { buf, code, input_offset: used } = result;
            if (
              !Number.isSafeInteger(used) || used < 0 || used > input.length
            ) {
              throw new Error("invalid Brotli input offset");
            }
            offset += used;
            if (buf.length) controller.enqueue(buf);
            if (code === codes.NeedsMoreOutput) {
              if (!used && !buf.length) {
                throw new Error("no Brotli decoder progress");
              }
              continue;
            }
            if (code !== codes.ResultSuccess && code !== codes.NeedsMoreInput) {
              throw new Error(`Brotli decompression failed with code ${code}`);
            }
            if (offset !== chunk.byteLength) {
              throw new Error("unconsumed Brotli input");
            }
            complete = code === codes.ResultSuccess;
            return;
          } finally {
            result.free();
          }
        }
      } catch (error) {
        dispose();
        throw error;
      }
    },
    flush() {
      dispose();
      if (!complete) throw new Error("incomplete Brotli stream");
    },
  });
  // Upstream failures and downstream cancellations need not call flush().
  return { stream, dispose };
}
