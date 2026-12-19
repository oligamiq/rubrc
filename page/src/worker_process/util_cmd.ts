import { allocateMemories, type CoreAsset, type MemoryMode, MultiStartupError, selectMemory } from "../wasm_memory.ts";
declare const __RUBRC_VFS_CORES__: Record<MemoryMode, CoreAsset> | null;
type PreparedCore = {
  threadSpawnModule: WebAssembly.Module;
  memories: Record<string, WebAssembly.Memory>;
  mode: MemoryMode;
};
import { enableMeasurementTrace } from "../measurement_trace_policy.ts";
import { SharedObject, SharedObjectRef } from "@oligami/shared-object";
import { WASIFarmAnimal } from "@oligami/browser_wasi_shim-threads";
import { wasi } from "@bjorn3/browser_wasi_shim";
import type { Ctx } from "../ctx";
import { get_data } from "../cat";
import { write_data } from "../write_data";
import { custom_instantiate } from "./vfs_bindings/inst";
import { set_fake_worker } from "./vfs_bindings/common";
import { prebindWasiMemory } from "./prebind_wasi_memory.ts";
import { VFS_INITIAL_MEMORY_PAGES } from "./vfs_bindings/memory_limits.ts";
import { createBoundedCoreDecoder, get_brotli_decompress_stream } from "../../../lib/src/brotli_stream";
import { createParallelPartStream } from "./parallel_part_download.ts";
import {
  createAdditionalSysrootStatusEndpoint,
  createStartupSysrootStatusEndpoint,
  STARTUP_SYSROOT_TIMEOUT_MS,
  type VfsReadyResult,
} from "../vfs_readiness.ts";
import { startVfsDebugTracePump } from "../vfs_debug_trace.ts";
import { observeAsyncFailure } from "../terminal_channel_lifecycle.ts";
import {
  createUtilityWorkerMessageHandler,
  createUtilityWorkerStateMachine,
  type UtilityWorkerInbound,
} from "../runtime_worker_protocol.ts";
import { createRustSrcFsEndpoint } from "../rust_src_vfs_rpc.ts";
import { VFS_THREAD_INITIAL_CAPACITY } from "../runtime_parallelism.ts";
import { readVfsMemorySnapshot } from "../vfs_memory_measurements.ts";

import thread_spawn_path from "./guest/thread_spawn.ts?worker&url";
import type { GuestAlarm } from "../guest_alarm.ts";
import worker_background_worker_url from "./vfs_bindings/worker_background_worker.ts?worker&url";

await set_fake_worker();

import {
  createAnalyzerConsole,
  dispatchSpecialInput,
  routeTerminalWrite,
} from "./lsp_dispatch.ts";

const shared: SharedObject[] = [];
let stopMemoryMeasurements: (() => void) | undefined;

const utilityWorker = createUtilityWorkerStateMachine({
  prepareAnimal: prepareUtilityAnimal,
  createAnimal: createUtilityAnimal,
  startGuest: startUtilityGuest,
  postMessage: (message) => globalThis.postMessage(message),
  onFailure: () => {
    stopMemoryMeasurements?.();
    stopMemoryMeasurements = undefined;
    for (const object of shared.splice(0)) object.bc.close();
  },
});

const handleUtilityMessage = createUtilityWorkerMessageHandler({
  machine: utilityWorker,
  postMessage: (message) => globalThis.postMessage(message),
});

globalThis.addEventListener("message", (event) => {
  void handleUtilityMessage(event.data);
});

// ThreadSpawner requires the real module at construction; only this prerequisite
// is loaded pre-adoption. vfs_root instantiation and guest work stay post-adoption.
async function prepareUtilityAnimal(
  message: Extract<UtilityWorkerInbound, { type: "initialize" }>,
  signal: AbortSignal,
): Promise<PreparedCore> {
  const cores = __RUBRC_VFS_CORES__;
  const selection = selectMemory(message.memory ?? "auto", Object.keys(cores?.multi.memories ?? {}).length);
  const { mode } = selection;
  const warning = message.fallback ?? selection.warning ?? "";
  globalThis.postMessage({type: "memory-selected", generation: message.generation, mode, warning});
  const asset = cores?.[mode];
  const descriptors = asset?.memories ?? {
    memory: { initial: VFS_INITIAL_MEMORY_PAGES, maximum: 32775, shared: true },
  };
  const { ctx }: { ctx: Ctx } = message;
  console.log("loading virtualized vfs component");

  const writeTerminal = new SharedObjectRef(ctx.terminal_id).proxy<
    (args: { sessionId: number; data: Uint8Array }) => Promise<void>
  >();

  // A failed shared service (terminal RPC or Brotli initialization) is not
  // evidence against the selected core. Never restart the runtime for it.
  let commonFailure = false;
  const sharedService = async <T>(operation: () => Promise<T>): Promise<T> => {
    try {
      return await operation();
    } catch (error) {
      commonFailure = true;
      throw error;
    }
  };
  const terminal = (args: { sessionId: number; data: Uint8Array }) =>
    sharedService(() => writeTerminal(args));

  const status = `[VFS] Wasm memory: ${mode} (${Object.keys(descriptors).length} shared)${warning ? ` — warning: ${warning}; using single` : ""}`;
  if (warning) console.warn(status);
  else console.info(status);
  await terminal({sessionId: 0, data: new TextEncoder().encode(`${status}\r\n`)});

  async function getCachedWasm(
    key: string,
  ): Promise<WebAssembly.Module | null> {
    if (typeof indexedDB === "undefined") return null;
    return new Promise((resolve) => {
      try {
        const req = indexedDB.open("wasm_cache", 1);
        req.onupgradeneeded = () => req.result.createObjectStore("modules");
        req.onsuccess = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains("modules")) {
            resolve(null);
            return;
          }
          try {
            const tx = db.transaction("modules", "readonly");
            const store = tx.objectStore("modules");
            const getReq = store.get(key);
            getReq.onsuccess = () => resolve(getReq.result || null);
            getReq.onerror = () => resolve(null);
          } catch (e) {
            resolve(null);
          }
        };
        req.onerror = () => resolve(null);
      } catch (e) {
        resolve(null);
      }
    });
  }

  async function cacheWasm(
    key: string,
    module: WebAssembly.Module,
  ): Promise<void> {
    if (typeof indexedDB === "undefined") return;
    return new Promise((resolve) => {
      try {
        const req = indexedDB.open("wasm_cache", 1);
        req.onupgradeneeded = () => req.result.createObjectStore("modules");
        req.onsuccess = () => {
          const db = req.result;
          try {
            const tx = db.transaction("modules", "readwrite");
            const store = tx.objectStore("modules");
            store.put(module, key);
            tx.oncomplete = () => resolve();
            tx.onerror = () => resolve();
          } catch (e) {
            resolve();
          }
        };
        req.onerror = () => resolve();
      } catch (e) {
        resolve();
      }
    });
  }

  const vfs_wasm_path = asset
    ? new URL(asset.file, import.meta.url).href
    : new URL("./vfs_bindings/vfs.core.wasm", import.meta.url).href;
  let vfs_wasm: WebAssembly.Module | null = null;
  let disposeCoreDecoder: (() => void) | undefined;

  try {
    if (import.meta.env.PROD) {
      const manifestUrl = new URL(vfs_wasm_path);
      manifestUrl.pathname += ".br.json";
      manifestUrl.hash = "";

      const manifestRes = await fetch(manifestUrl.href, { signal });
      if (!manifestRes.ok) {
        throw new Error(
          `Failed to fetch manifest: ${manifestUrl.href} ${manifestRes.status} ${manifestRes.statusText}`,
        );
      }
      const manifest = await manifestRes.json();

      if (
        manifest.version !== 1 ||
        manifest.encoding !== "br" ||
        !manifest.parts ||
        !Array.isArray(manifest.parts) ||
        manifest.parts.length === 0
      ) {
        throw new Error(`Invalid manifest at ${manifestUrl.href}`);
      }
      if (
        typeof manifest.originalFile !== "string" ||
        !/^vfs\.core-.*\.wasm$/.test(manifest.originalFile) ||
        manifest.originalFile.includes("/") ||
        manifest.originalFile.includes("\\") ||
        manifest.originalFile.includes("..")
      ) {
        throw new Error(`Invalid originalFile in manifest`);
      }
      if (
        !manifestUrl.pathname.endsWith(`/${manifest.originalFile}.br.json`)
      ) {
        throw new Error(`Manifest URL basename does not match originalFile`);
      }
      if (
        !Number.isSafeInteger(manifest.originalSize) ||
        manifest.originalSize <= 0
      ) {
        throw new Error(`Invalid originalSize in manifest`);
      }
      if (
        !Number.isSafeInteger(manifest.compressedSize) ||
        manifest.compressedSize <= 0
      ) {
        throw new Error(`Invalid compressedSize in manifest`);
      }

      let totalPartSize = 0;
      for (let i = 0; i < manifest.parts.length; i++) {
        const part = manifest.parts[i];
        const expectedPartFile = `${manifest.originalFile}.br.part-${
          i
            .toString()
            .padStart(3, "0")
        }`;
        if (part.file !== expectedPartFile) {
          throw new Error(
            `Invalid part file in manifest: expected ${expectedPartFile}, got ${part.file}`,
          );
        }
        if (
          !Number.isSafeInteger(part.size) ||
          part.size <= 0 ||
          part.size > 25165824
        ) {
          throw new Error(`Invalid part size in manifest`);
        }
        totalPartSize += part.size;
      }
      if (totalPartSize !== manifest.compressedSize) {
        throw new Error(`Manifest part sizes do not match compressedSize`);
      }

      const cacheKey = `${manifestUrl.href}?etag=${manifest.compressedSize}`;
      vfs_wasm = await getCachedWasm(cacheKey);

      if (vfs_wasm) {
        await terminal({
          sessionId: 0,
          data: new TextEncoder().encode(
            `[VFS] Loaded compiled Wasm from local cache.\r\n`,
          ),
        });
      } else {
        const total = manifest.compressedSize;
        const bounded = import.meta.env?.VITE_RUBRC_BOUNDED_CORE_BROTLI === "1"
          ? await sharedService(() => createBoundedCoreDecoder())
          : undefined;
        disposeCoreDecoder = bounded?.dispose;
        const decompressStream = bounded?.stream ?? await sharedService(() => get_brotli_decompress_stream());

        let loaded = 0;
        let reportedLoaded = 0;
        let progressError: unknown | undefined;
        let progressOutput: Promise<void> | null = null;
        const flushProgress = async (): Promise<void> => {
          while (reportedLoaded !== loaded) {
            const snapshot = loaded;
            reportedLoaded = snapshot;
            let progressMsg = `\r\x1b[K[VFS] Downloading: ${
              (snapshot / 1024 / 1024).toFixed(2)
            }MB`;
            if (total > 0) {
              const percent = Math.round((snapshot / total) * 100);
              progressMsg += `/${
                (total / 1024 / 1024).toFixed(2)
              }MB (${percent}%)`;
            }
            await terminal({
              sessionId: 0,
              data: new TextEncoder().encode(progressMsg),
            });
          }
        };
        const scheduleProgress = (): void => {
          if (progressOutput || progressError !== undefined) return;
          progressOutput = flushProgress()
            .catch((error) => {
              progressError = error;
            })
            .finally(() => {
              progressOutput = null;
              if (progressError === undefined && reportedLoaded !== loaded) {
                scheduleProgress();
              }
            });
        };

        const partStream = createParallelPartStream({
          parts: manifest.parts,
          manifestUrl: manifestUrl.href,
          signal,
          onChunk(bytes) {
            loaded += bytes;
            scheduleProgress();
          },
        });
        const compressedReadable = partStream.stream.pipeThrough(
          new TransformStream({
            transform(chunk, controller) {
              controller.enqueue(chunk);
            },
            async flush() {
              await progressOutput;
              if (progressError !== undefined) throw progressError;
              if (loaded !== manifest.compressedSize) {
                throw new Error(
                  `Total size mismatch: loaded ${loaded}, expected ${manifest.compressedSize}`,
                );
              }
              await terminal({
                sessionId: 0,
                data: new TextEncoder().encode(
                  `\r\n[VFS] Finalizing compilation...\r\n`,
                ),
              });
            },
          }),
        );

        let decompressedLoaded = 0;
        const validationStream = new TransformStream({
          transform(chunk, controller) {
            decompressedLoaded += chunk.byteLength;
            if (decompressedLoaded > manifest.originalSize) {
              controller.error(
                new Error("Decompressed size exceeds originalSize"),
              );
              return;
            }
            controller.enqueue(chunk);
          },
          flush(controller) {
            if (decompressedLoaded !== manifest.originalSize) {
              controller.error(
                new Error(
                  `Decompressed size (${decompressedLoaded}) does not match originalSize (${manifest.originalSize})`,
                ),
              );
            }
          },
        });

        const decompressedReadable = compressedReadable
          .pipeThrough(decompressStream)
          .pipeThrough(validationStream);

        vfs_wasm = await WebAssembly.compileStreaming(
          new Response(decompressedReadable, {
            headers: { "Content-Type": "application/wasm" },
          }),
        );
        await partStream.cacheReady;

        await cacheWasm(cacheKey, vfs_wasm);
        await terminal({
          sessionId: 0,
          data: new TextEncoder().encode(`[VFS] Wasm ready and cached.\r\n`),
        });
      }
    } else {
      let response = await fetch(vfs_wasm_path, { signal });
      if (!response.ok) {
        throw new Error(
          `Failed to fetch ${vfs_wasm_path}: ${response.status} ${response.statusText}`,
        );
      }
      const etag = response.headers.get("etag") ||
        response.headers.get("last-modified") ||
        "unknown";
      const cacheKey = `${vfs_wasm_path}?etag=${etag}`;
      vfs_wasm = await getCachedWasm(cacheKey);

      if (vfs_wasm) {
        await terminal({
          sessionId: 0,
          data: new TextEncoder().encode(
            `[VFS] Loaded compiled Wasm from local cache.\r\n`,
          ),
        });
        response.body?.cancel(); // Cancel download to save bandwidth
      } else {
        const contentLength = response.headers.get("Content-Length");
        const total = parseInt(contentLength || "0", 10);

        const { readable, writable } = new TransformStream();
        (async () => {
          const writer = writable.getWriter();
          const reader = response.body?.getReader();
          if (!reader) {
            await writer.close();
            return;
          }
          try {
            let loaded = 0;
            while (true) {
              const { done, value } = await reader.read();
              if (done) break;
              loaded += value.byteLength;
              let progressMsg = `\r\x1b[K[VFS] Downloading: ${
                (
                  loaded / 1024 / 1024
                ).toFixed(2)
              }MB`;
              if (total > 0) {
                const percent = Math.round((loaded / total) * 100);
                progressMsg += `/${
                  (total / 1024 / 1024).toFixed(
                    2,
                  )
                }MB (${percent}%)`;
              }
              await terminal({
                sessionId: 0,
                data: new TextEncoder().encode(progressMsg),
              });
              await writer.write(value);
            }
            await terminal({
              sessionId: 0,
              data: new TextEncoder().encode(
                `\r\n[VFS] Finalizing compilation...\r\n`,
              ),
            });
            await writer.close();
          } catch (e) {
            await writer.abort(e);
          }
        })();

        vfs_wasm = await WebAssembly.compileStreaming(
          new Response(readable, {
            headers: response.headers,
            status: response.status,
            statusText: response.statusText,
          }),
        );

        // Cache it for next time
        await cacheWasm(cacheKey, vfs_wasm);
        await terminal({
          sessionId: 0,
          data: new TextEncoder().encode(`[VFS] Wasm ready and cached.\r\n`),
        });
      }
    }
    if (!vfs_wasm) throw new Error("VFS module was not loaded");
    signal.throwIfAborted();
    const memories = allocateMemories(vfs_wasm, descriptors);
    return {threadSpawnModule: vfs_wasm, memories, mode};
  } catch (err) {
    signal.throwIfAborted();
    if (mode === "multi" && !commonFailure && !(err instanceof Error && err.name === "AbortError") &&
        typeof SharedArrayBuffer !== "undefined" && globalThis.crossOriginIsolated && navigator.onLine !== false) {
      throw new MultiStartupError(`multi core preparation failed: ${err}`);
    }
    await terminal({
      sessionId: 0,
      data: new TextEncoder().encode(
        `\r\n[VFS] Error loading Wasm: ${err}\r\n`,
      ),
    });
    throw err;
  } finally {
    disposeCoreDecoder?.();
  }

}

function createUtilityAnimal(
  message: Extract<UtilityWorkerInbound, { type: "initialize" }>,
  {threadSpawnModule, memories}: PreparedCore,
): WASIFarmAnimal {
  const vfs_threads = VFS_THREAD_INITIAL_CAPACITY;
  return new WASIFarmAnimal(
    message.wasiRef,
    [], // args
    [`VFS_THREADS=${vfs_threads}`, "VFS_DEBUG_TRACE=1"], // env
    {
      can_thread_spawn: true,
      thread_spawn_worker_url: new URL(thread_spawn_path, import.meta.url).href,
      thread_spawn_wasm: threadSpawnModule,
      worker_background_worker_url: new URL(
        worker_background_worker_url,
        import.meta.url,
      ).href,
      share_memory: memories,
    },
  );
}

async function startUtilityGuest(
  animal: WASIFarmAnimal,
  message: Extract<UtilityWorkerInbound, { type: "initialize" }>,
  {threadSpawnModule: vfs_wasm, mode}: PreparedCore,
): Promise<void> {
  const { ctx }: { ctx: Ctx } = message;
  await animal.wait_worker_background_worker();

  const terminal = new SharedObjectRef(ctx.terminal_id).proxy<
    (args: { sessionId: number; data: Uint8Array }) => Promise<void>
  >();
  const lsp = new SharedObjectRef(ctx.ls_id).proxy<
    (args: { data: Uint8Array }) => Promise<void>
  >();
  const waiter = new SharedObjectRef(ctx.waiter_id).proxy<{
    set_end_of_exec: (_end_of_exec: boolean) => Promise<void>;
  }>();

  const debugTraceEnabled = enableMeasurementTrace(import.meta.env.VITE_RUBRC_LSP_TEST, import.meta.env.VITE_RUBRC_MEASUREMENT_TRACE);
  const emitDebugTrace = (chunk: string) => {
    console.debug("[vfs-stall-trace]", chunk);
  };
  const sharedMemory = animal.get_share_memory();
  prebindWasiMemory(animal, sharedMemory.memory);
  let diagnosticExports: WebAssembly.Exports | undefined;
  const analyzerConsole = createAnalyzerConsole();
  const vfs_root = await custom_instantiate(
    vfs_wasm,
    animal.wasiImport as any,
    animal.wasiThreadImport as any,
    sharedMemory,
    (idx, unknown: any) => {
      if (unknown.name === "terminalWrite") {
        return routeTerminalWrite(
          unknown.args.session_id,
          unknown.args.data,
          (data) => {
            observeAsyncFailure(lsp({ data: data as any }), console.error);
          },
          (sessionId, data) => {
            observeAsyncFailure(
              terminal({ sessionId, data: data as any }),
              console.error,
            );
          },
          analyzerConsole,
        );
      }
      return animal.call_unknown_fn(idx, unknown);
    },
    debugTraceEnabled && mode === "single" ? (exports) => { diagnosticExports = exports; } : undefined,
    (message.wasiRef as { guestAlarm?: GuestAlarm }).guestAlarm,
  ).catch((error) => {
    if (mode === "multi" && (error instanceof WebAssembly.LinkError ||
        error instanceof WebAssembly.RuntimeError || error instanceof RangeError)) {
      throw new MultiStartupError(`multi instantiation failed: ${error}`);
    }
    throw error;
  });
  stopMemoryMeasurements?.();
  stopMemoryMeasurements = undefined;
  const reportMemory = (stage: string) => {
    if (!diagnosticExports) return;
    let snapshot: Record<string, unknown>;
    try {
      snapshot = readVfsMemorySnapshot(diagnosticExports, sharedMemory.memory);
    } catch (error) {
      snapshot = { status: "error", error: String(error) };
    }
    console.info(`[startup-memory] ${JSON.stringify({
      stage, workerTimeOrigin: performance.timeOrigin,
      epochMs: performance.timeOrigin + performance.now(), ...snapshot,
    })}`);
  };
  if (debugTraceEnabled) {
    // Sample from independent JS boundaries/timers only, never host callbacks.
    reportMemory("after-instantiation");
    const timer = setInterval(() => reportMemory("poll"), 5000);
    const end = setTimeout(() => stopMemoryMeasurements?.(), 10 * 60_000);
    stopMemoryMeasurements = () => { clearInterval(timer); clearTimeout(end); };
    startVfsDebugTracePump({
      root: vfs_root,
      memory: sharedMemory.memory,
      emit: emitDebugTrace,
    });
  }

  console.log("vfs component instantiated", vfs_root);

  // Initialize VFS component (runs its main function which sets up thread pool etc.)
  animal.start(vfs_root as any);
  if (debugTraceEnabled) reportMemory("after-vfs-main");

  // Initialize main session
  vfs_root.dispatch(0, 3, 0, 0);

  const get_terminal_size = new SharedObjectRef(ctx.get_terminal_size_id)
    .proxy<
      () => Promise<{ cols: number; rows: number }>
    >();
  const { cols, rows } = await get_terminal_size();
  vfs_root.dispatch(0, 1, cols, rows);

  shared.push(
    new SharedObject(({ sessionId }: { sessionId: number }) => {
      vfs_root.dispatch(sessionId, 3, 0, 0);
    }, ctx.create_session_id),
  );

  shared.push(
    new SharedObject(({ sessionId, c }: { sessionId: number; c: number }) => {
      (async () => {
        try {
          console.log(
            `[Worker] input_char for session ${sessionId}, char code: ${c}`,
          );
          vfs_root.dispatch(sessionId, 0, c, 0);
        } catch (e) {
          await terminal({
            sessionId,
            data: new TextEncoder().encode(`Error: ${e}\r\n`),
          });
        }
      })();
    }, ctx.input_char_id),
  );

  shared.push(
    new SharedObject(
      createAdditionalSysrootStatusEndpoint(vfs_root),
      ctx.load_additional_sysroot_id,
    ),
  );

  shared.push(
    new SharedObject(
      createRustSrcFsEndpoint(vfs_root, sharedMemory.memory),
      ctx.rust_src_fs_id,
    ),
  );

  shared.push(
    new SharedObject(
      ({
        sessionId,
        data,
      }: {
        sessionId: number;
        data: string | number[] | Uint8Array;
      }) => {
        if (
          dispatchSpecialInput(vfs_root, animal.get_share_memory().memory, {
            sessionId,
            data,
          })
        ) {
          return;
        }

        if (typeof data !== "string") {
          throw new Error("terminal input must be a string");
        }
        try {
          for (const char of data) {
            const codePoint = char.codePointAt(0);
            if (codePoint !== undefined) {
              vfs_root.dispatch(sessionId, 0, codePoint, 0);
            }
          }
        } catch (error) {
          observeAsyncFailure(
            terminal({
              sessionId,
              data: new TextEncoder().encode(`Error: ${error}\r\n`),
            }),
            console.error,
          );
        }
      },
      ctx.input_string_id,
    ),
  );

  shared.push(
    new SharedObject(({ sessionId, runId }: { sessionId: number; runId?: number }) => {
      vfs_root.dispatch(sessionId, 2, runId ?? 0, 0);
    }, ctx.interrupt_id),
  );

  shared.push(
    new SharedObject(
      ({
        sessionId,
        cols,
        rows,
      }: {
        sessionId: number;
        cols: number;
        rows: number;
      }) => {
        (async () => {
          try {
            vfs_root.dispatch(sessionId, 1, cols, rows);
          } catch (e) {
            await terminal({
              sessionId,
              data: new TextEncoder().encode(`Error: ${e}\r\n`),
            });
          }
        })();
      },
      ctx.resize_id,
    ),
  );

  shared.push(
    new SharedObject(({ sessionId }: { sessionId: number }) => {
      vfs_root.dispatch(sessionId, 5, 0, 0); // 5 is CloseSession
    }, ctx.close_session_id),
  );

  shared.push(
    new SharedObject(
      createStartupSysrootStatusEndpoint(vfs_root, {
        timeoutMs: STARTUP_SYSROOT_TIMEOUT_MS,
        ...(import.meta.env.VITE_RUBRC_LSP_TEST === "1" ? {
          onReady: (kind: 0 | 1) => console.info(`[startup-sysroot] ${JSON.stringify({
            kind: kind === 0 ? "rust-src" : "target-sysroot",
            epochMs: performance.timeOrigin + performance.now(),
          })}`),
        } : {}),
      }),
      ctx.install_startup_sysroots_id,
    ),
  );

  const vfs_ready = new SharedObjectRef(ctx.vfs_ready_id).proxy<
    (result: VfsReadyResult) => Promise<void>
  >();
  await vfs_ready({ ok: true });
}
