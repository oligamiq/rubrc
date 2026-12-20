import { WASIFarmAnimal } from "@oligami/browser_wasi_shim-threads";
import { ConsoleStdout, File, OpenFile, WASI } from "@bjorn3/browser_wasi_shim";
import {
  changes,
  type Image,
  materialize,
} from "../../../../lib/src/isolated_filesystem.ts";

interface ChildProcessWorkerInput {
  module: ArrayBuffer;
  wasiRef: ConstructorParameters<typeof WASIFarmAnimal>[0];
  image?: Image;
  credit?: Int32Array;
  args: string[];
  env: string[];
}

globalThis.onmessage = async (event: MessageEvent<ChildProcessWorkerInput>) => {
  try {
    const { module, wasiRef, image, credit, args, env } = event.data;
    const root = image && materialize(image);
    const output = (stderr: boolean) =>
      new ConsoleStdout((bytes) => {
        // Copy before handing memory back to the guest.
        for (let i = 0; i < bytes.length; i += 64 * 1024) {
          Atomics.store(credit!, 0, 0);
          globalThis.postMessage({
            stream: bytes.slice(i, i + 64 * 1024),
            stderr,
          });
          Atomics.wait(credit!, 0, 0);
        }
      });
    // Legacy CLI/test harnesses without an execution owner retain the old ABI.
    const wasi = root
      ? new WASI(args, env, [
        new OpenFile(new File([])),
        output(false),
        output(true),
        root,
      ])
      : new WASIFarmAnimal(wasiRef, args, env);
    let exited = false;
    const imports = wasi.wasiImport;
    const wasmImports = {
      wasi_snapshot_preview1: root
        ? {
          ...imports,
          proc_exit: (code: number) => {
            exited = true;
            return imports.proc_exit(code);
          },
        }
        : imports,
    };
    // Only this disposable Worker owns the isolated run. Instantiate here
    // without awaiting a background compile; cancellation stays on the parent.
    const instance = root
      ? new WebAssembly.Instance(new WebAssembly.Module(module), wasmImports)
      : (await WebAssembly.instantiate(module, wasmImports)).instance;
    const status = wasi.start(
      instance as WebAssembly.Instance & {
        exports: { memory: WebAssembly.Memory; _start(): unknown };
      },
    );
    globalThis.postMessage({
      status: status >>> 0,
      graceful: true,
      ...(root && image
        ? { reason: exited ? 1 : 0, delta: changes(root.dir, image) }
        : {}),
    });
  } catch (error) {
    globalThis.postMessage({
      status: 126,
      error: String(error),
      graceful: false,
    });
  }
};
