import { ConsoleStdout, File, OpenFile } from "@bjorn3/browser_wasi_shim";
import { WASIFarm } from "@oligami/browser_wasi_shim-threads";
import { buildPreopenDirectory } from "./build_preopen.ts";
import { prepareCachedSysroot } from "./sysroot_cache.ts";
import {
  buildRepeatedCommands,
  computeWorkerWatchdogMs,
  parsePositiveInt,
} from "./vfs_debug_config.ts";

const command = [
  "rustc",
  "/src/main.rs",
  "--sysroot",
  "/sysroot",
  "--target",
  "wasm32-wasip1",
  "-Ccodegen-units=1",
  "-Clinker-flavor=wasm-ld",
  "-Clinker=wasm-ld",
];

const timeoutMs = parsePositiveInt(
  Deno.env.get("VFS_DEBUG_TIMEOUT_MS"),
  60000,
  "VFS_DEBUG_TIMEOUT_MS",
);
const threads = parsePositiveInt(
  Deno.env.get("VFS_DEBUG_THREADS"),
  8,
  "VFS_DEBUG_THREADS",
);
const runs = parsePositiveInt(
  Deno.env.get("VFS_DEBUG_RUNS"),
  2,
  "VFS_DEBUG_RUNS",
);
const memoryReserveCount = parsePositiveInt(
  Deno.env.get("VFS_DEBUG_MEMORY_RESERVE_COUNT"),
  1,
  "VFS_DEBUG_MEMORY_RESERVE_COUNT",
);
const memoryReservePages = parsePositiveInt(
  Deno.env.get("VFS_DEBUG_MEMORY_RESERVE_PAGES"),
  1024,
  "VFS_DEBUG_MEMORY_RESERVE_PAGES",
);
const rustcMemoryReservePages = parsePositiveInt(
  Deno.env.get("VFS_DEBUG_RUSTC_MEMORY_RESERVE_PAGES"),
  4096,
  "VFS_DEBUG_RUSTC_MEMORY_RESERVE_PAGES",
);
const skipMemoryReserve = Deno.env.get("VFS_DEBUG_SKIP_MEMORY_RESERVE") === "1";
const workerWatchdogMs = computeWorkerWatchdogMs({
  commandTimeoutMs: timeoutMs,
  runs,
  perRunMultiplier: 2,
  graceMs: 60000,
});

const testDir = "./test_workspace_rustc";
const sysroot = await prepareCachedSysroot();
console.log(
  `Prepared ${sysroot.expandedSysroot} from ${sysroot.source}: ${sysroot.cacheArchive}`,
);

const preopen = await buildPreopenDirectory(".", testDir);
const farm = new WASIFarm(
  new OpenFile(new File([])),
  ConsoleStdout.lineBuffered((message) =>
    console.log(`[WASI stdout] ${message}`)
  ),
  ConsoleStdout.lineBuffered((message) =>
    console.error(`[WASI stderr] ${message}`)
  ),
  [preopen],
  { allocator_size: 100 * 1024 * 1024 },
);

const worker = new Worker(
  new URL("./debug_rustc_shell_thread_spawn_worker.ts", import.meta.url),
  { type: "module" },
);

const sourceCode = Deno.readTextFileSync(
  new URL("./fixtures/test_debug.rs", import.meta.url),
);

const result = await new Promise<{
  ok: boolean;
  output: string;
  error?: string;
}>((resolve) => {
  const timer = setTimeout(() => {
    worker.terminate();
    resolve({
      ok: false,
      output: "",
      error: `debug worker did not respond within ${workerWatchdogMs}ms`,
    });
  }, workerWatchdogMs);

  worker.onmessage = (event) => {
    clearTimeout(timer);
    resolve(event.data);
  };
  worker.onerror = (event) => {
    clearTimeout(timer);
    resolve({ ok: false, output: "", error: event.message });
  };
  worker.postMessage({
    wasiRef: farm.get_ref(),
    commands: buildRepeatedCommands(command, runs),
    threads,
    timeoutMs,
    memoryReserveCount,
    memoryReservePages,
    rustcMemoryReservePages,
    skipMemoryReserve,
    sourceCode,
  });
});

worker.terminate();
console.log(result.output);
if (!result.ok) {
  console.error(`VFS debug failed: ${result.error ?? "command timed out"}`);
  Deno.exit(1);
}
