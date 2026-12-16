import { RUST_ANALYZER_MAIN_LOOP_THREADS_WASI } from "./runtime_parallelism.ts";

export function createRustAnalyzerLightweightOptions(
  numThreads = RUST_ANALYZER_MAIN_LOOP_THREADS_WASI,
): {
  linkedProjects: [];
  cargo: { buildScripts: { enable: false }; autoreload: false };
  procMacro: { enable: false };
  checkOnSave: { enable: false };
  cachePriming: { enable: false };
  numThreads: number;
} {
  return {
    linkedProjects: [],
    cargo: { buildScripts: { enable: false }, autoreload: false },
    procMacro: { enable: false },
    checkOnSave: { enable: false },
    cachePriming: { enable: false },
    numThreads,
  };
}

// Match rust-analyzer's stitched sysroot without first running Cargo against
// read-only rust-src. Root modules here are relative to sysroot_src, not `/`.
const sysrootDeps = {
  alloc: ["core"],
  backtrace: [],
  core: [],
  panic_abort: [],
  panic_unwind: [],
  proc_macro: ["std", "core"],
  profiler_builtins: [],
  std: [
    // std includes backtrace by path. Keep its cached root reachable when
    // rust-analyzer prunes unreferenced crates from JSON sysroots.
    "backtrace",
    "alloc",
    "panic_unwind",
    "panic_abort",
    "core",
    "profiler_builtins",
    "unwind",
    "std_detect",
    "test",
  ],
  std_detect: [],
  test: [],
  unwind: [],
} as const;

type SysrootCrate = keyof typeof sysrootDeps;

function createSysrootProject() {
  const names = Object.keys(sysrootDeps) as SysrootCrate[];
  return {
    crates: names.map((display_name) => {
      const dir = display_name === "std_detect"
        ? "stdarch/crates/std_detect"
        : display_name;
      return {
        display_name,
        root_module: `${dir}/src/lib.rs`,
        edition: "2024",
        is_workspace_member: false,
        // Preserve the shared source root used by the bundled Salsa cache.
        source: { include_dirs: ["."], exclude_dirs: [] },
        deps: sysrootDeps[display_name].map((name) => ({
          name,
          crate: names.indexOf(name),
        })),
      };
    }),
  };
}

export function createRustAnalyzerProjectJson() {
  return {
    sysroot: "/sysroot" as const,
    sysroot_src: "/sysroot/lib/rustlib/src/rust/library" as const,
    sysroot_project: createSysrootProject(),
    crates: [
      {
        display_name: "rubrc-main",
        root_module: "/src/main.rs",
        edition: "2021",
        deps: [],
      },
    ],
  };
}

export function createRustAnalyzerProjectSettings(
  numThreads = RUST_ANALYZER_MAIN_LOOP_THREADS_WASI,
) {
  return {
    linkedProjects: [createRustAnalyzerProjectJson()],
    cargo: {
      sysroot: "/sysroot" as const,
      buildScripts: { enable: false },
      autoreload: true,
    },
    procMacro: { enable: false },
    checkOnSave: { enable: false },
    cachePriming: { enable: false },
    numThreads,
  };
}

const freezeConfiguration = <T extends object>(value: T): T => {
  for (const child of Object.values(value)) {
    if (child !== null && typeof child === "object") freezeConfiguration(child);
  }
  return Object.freeze(value);
};

export function createRustAnalyzerConfigurationState(
  numThreads = RUST_ANALYZER_MAIN_LOOP_THREADS_WASI,
  singleProjectInitialization = false,
) {
  // One immutable full snapshot preserves project identity and selected threads
  // across initialization, configuration responses, and legacy activation.
  const projectSettings = freezeConfiguration(
    createRustAnalyzerProjectSettings(numThreads),
  );
  const initializationOptions = singleProjectInitialization
    ? projectSettings
    : freezeConfiguration(createRustAnalyzerLightweightOptions(numThreads));
  let settings = initializationOptions;

  return {
    initializationOptions: () => initializationOptions,
    activateProject: () => {
      if (singleProjectInitialization) return null;
      settings = projectSettings;
      return projectSettings;
    },
    response: (items: readonly { section?: string | null }[]) =>
      items.map((item) => item.section === "rust-analyzer" ? settings : null),
  };
}
