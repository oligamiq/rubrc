import { ConsoleStdout, Fd, WASI } from "@bjorn3/browser_wasi_shim";
import { CHUNK } from "../../../lib/src/builtin_bridge.ts";

// Only a private one-stage mailbox is shared. No WVL thread, farm, VFS or
// descriptor from the parent can be left locked by Worker.terminate().
globalThis.onmessage = async (
  { data }: {
    data: {
      module: WebAssembly.Module;
      argv: string[];
      mailbox: SharedArrayBuffer;
    };
  },
) => {
  const { module, argv, mailbox } = data;
  const state = new Int32Array(mailbox, 0, 2);
  const buffer = new Uint8Array(mailbox, 8);
  const request = (kind: number, value: number) => {
    Atomics.store(state, 0, 0);
    globalThis.postMessage({ kind, value });
    Atomics.wait(state, 0, 0);
    return Atomics.load(state, 1);
  };
  class Input extends Fd {
    fd_read(size: number) {
      const n = size ? request(1, Math.min(CHUNK, size)) : 0;
      return { ret: 0, data: buffer.slice(0, n) };
    }
  }
  const output = (kind: number) =>
    new ConsoleStdout((bytes) => {
      for (let off = 0; off < bytes.length; off += CHUNK) {
        const chunk = bytes.subarray(off, off + CHUNK);
        buffer.set(chunk);
        request(kind, chunk.length);
      }
    });
  try {
    const wasi = new WASI(argv, [], [new Input(), output(2), output(3)]);
    const instance = await WebAssembly.instantiate(module, {
      wasi_snapshot_preview1: wasi.wasiImport,
    });
    const value = wasi.start(instance as Parameters<typeof wasi.start>[0]);
    globalThis.postMessage({ kind: 4, value });
  } catch (error) {
    console.error(error);
    globalThis.postMessage({ kind: 4, value: 126 });
  }
};
