import init, {
  BrotliDecStream,
  BrotliStreamResultCode,
} from "brotli-dec-wasm/web"; // Import the default export
import { fetchCompressedStream } from "./fetch_compressed_stream.ts";
import { boundedBrotli } from "./bounded_brotli.ts";
// @ts-ignore
import brotli_dec_wasm_bg from "brotli-dec-wasm/web/bg.wasm?wasm&url"; // Import the wasm file

const promise = init(brotli_dec_wasm_bg); // Import is async in browsers due to wasm requirements!

export async function createBoundedCoreDecoder() {
  await promise;
  return boundedBrotli(new BrotliDecStream(), BrotliStreamResultCode);
}

// 1MB output buffer
const OUTPUT_SIZE = 1024 * 1024;

export const get_brotli_decompress_stream = async (): Promise<
  TransformStream<Uint8Array, Uint8Array>
> => {
  await promise;

  const decompressStream = new BrotliDecStream();
  const decompressionStream = new TransformStream({
    transform(chunk, controller) {
      let resultCode: number;
      let inputOffset = 0;

      // Decompress this chunk, producing up to OUTPUT_SIZE output bytes at a time, until the
      // entire input has been decompressed.

      do {
        const input = chunk.slice(inputOffset);
        const result = decompressStream.decompress(input, OUTPUT_SIZE);
        controller.enqueue(result.buf);
        resultCode = result.code;
        inputOffset += result.input_offset;
      } while (resultCode === BrotliStreamResultCode.NeedsMoreOutput);
      if (
        resultCode !== BrotliStreamResultCode.NeedsMoreInput &&
        resultCode !== BrotliStreamResultCode.ResultSuccess
      ) {
        controller.error(`Brotli decompression failed with code ${resultCode}`);
      }
    },
    flush(controller) {
      controller.terminate();
    },
  });
  return decompressionStream;
};

export const fetch_compressed_stream = async (
  url: string | URL | globalThis.Request,
  signal?: AbortSignal,
  onCompressedBytes?: (bytes: number) => void,
): Promise<ReadableStream<Uint8Array>> =>
  await fetchCompressedStream(url, signal, {
    cacheStorage: "caches" in globalThis ? caches : undefined,
    fetch,
    reportCacheError(error) {
      console.warn("Failed to cache compressed asset", error);
    },
    getDecompressStream: get_brotli_decompress_stream,
    onCompressedBytes,
  });
