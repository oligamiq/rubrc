import {
  createRustAnalyzerConfigurationState,
  createRustAnalyzerLightweightOptions,
  createRustAnalyzerProjectSettings,
} from "./rust_lsp_config.ts";

const assertEquals = (actual: unknown, expected: unknown, message: string) => {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(
      `${message}\nexpected: ${JSON.stringify(expected)}\nactual: ${
        JSON.stringify(actual)
      }`,
    );
  }
};

Deno.test("lightweight rust-analyzer options have the exact startup shape", () => {
  assertEquals(
    createRustAnalyzerLightweightOptions(),
    {
      linkedProjects: [],
      cargo: { buildScripts: { enable: false }, autoreload: false },
      procMacro: { enable: false },
      checkOnSave: { enable: false },
      cachePriming: { enable: false },
      numThreads: 1,
    },
    "lightweight options include project paths or differ from the startup shape",
  );
});

Deno.test("full rust-analyzer settings preserve the validated project shape", () => {
  const settings = createRustAnalyzerProjectSettings();
  const { sysroot_project, ...project } = settings.linkedProjects[0];
  assertEquals(
    { ...settings, linkedProjects: [project] },
    {
      linkedProjects: [
        {
          sysroot: "/sysroot",
          sysroot_src: "/sysroot/lib/rustlib/src/rust/library",
          crates: [
            {
              display_name: "rubrc-main",
              root_module: "/src/main.rs",
              edition: "2021",
              deps: [],
            },
          ],
        },
      ],
      cargo: {
        sysroot: "/sysroot",
        buildScripts: { enable: false },
        autoreload: true,
      },
      procMacro: { enable: false },
      checkOnSave: { enable: false },
      cachePriming: { enable: false },
      numThreads: 1,
    },
    "full project settings differ from the validated integration",
  );

  const crates = sysroot_project.crates;
  const expected: Record<string, string[]> = {
    alloc: ["core"],
    backtrace: [],
    core: [],
    panic_abort: [],
    panic_unwind: [],
    proc_macro: ["std", "core"],
    profiler_builtins: [],
    std: [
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
  };
  assertEquals(
    crates.map((c) => c.display_name).sort(),
    Object.keys(expected).sort(),
    "missing bundled sysroot crates",
  );
  for (const c of crates) {
    const name = c.display_name;
    const dir = name === "std_detect" ? "stdarch/crates/std_detect" : name;
    assertEquals(c.root_module, `${dir}/src/lib.rs`, `wrong root for ${name}`);
    assertEquals(c.is_workspace_member, false, `${name} treated as user code`);
    assertEquals(
      c.source,
      { include_dirs: ["."], exclude_dirs: [] },
      `${name} split out of the cached rust-src source root`,
    );
    assertEquals(
      c.deps.map((d) => d.name),
      expected[name],
      `wrong dependencies for ${name}`,
    );
    for (const dep of c.deps) {
      assertEquals(
        crates[dep.crate]?.display_name,
        dep.name,
        `invalid index for ${dep.name}`,
      );
    }
  }
});

Deno.test("rust-analyzer configuration builders return fresh objects", () => {
  const lightweight = createRustAnalyzerLightweightOptions();
  const nextLightweight = createRustAnalyzerLightweightOptions();
  const full = createRustAnalyzerProjectSettings();
  const nextFull = createRustAnalyzerProjectSettings();

  if (lightweight === nextLightweight || full === nextFull) {
    throw new Error("configuration builders reused a top-level object");
  }
  if (
    lightweight.cargo === nextLightweight.cargo ||
    full.linkedProjects === nextFull.linkedProjects
  ) {
    throw new Error("configuration builders reused a nested object");
  }
});

Deno.test("rust-analyzer configuration responses switch from lightweight to the full project", () => {
  const configuration = createRustAnalyzerConfigurationState();
  assertEquals(
    configuration.initializationOptions(),
    createRustAnalyzerLightweightOptions(),
    "initialization did not use lightweight settings",
  );
  assertEquals(
    configuration.response([
      { section: "rust-analyzer" },
      { section: "other-server" },
    ]),
    [createRustAnalyzerLightweightOptions(), null],
    "lightweight workspace/configuration response mismatch",
  );

  configuration.activateProject();

  assertEquals(
    configuration.response([{ section: "rust-analyzer" }]),
    [createRustAnalyzerProjectSettings()],
    "project workspace/configuration response stayed lightweight",
  );
});

Deno.test("single-init uses one immutable full snapshot and never downgrades", () => {
  const configuration = createRustAnalyzerConfigurationState(4, true);
  const initial = configuration.initializationOptions();
  assertEquals(
    initial,
    createRustAnalyzerProjectSettings(4),
    "full init mismatch",
  );
  for (let attempt = 0; attempt < 2; attempt++) {
    if (configuration.activateProject() !== null) {
      throw new Error(
        "single-init requested an activation configuration update",
      );
    }
    const response = configuration.response([{ section: "rust-analyzer" }])[0];
    if (
      response !== initial || configuration.initializationOptions() !== initial
    ) {
      throw new Error("single-init replaced its full configuration snapshot");
    }
  }
  if (
    !Object.isFrozen(initial) || !Object.isFrozen(initial.linkedProjects) ||
    !Object.isFrozen(initial.linkedProjects[0]) ||
    !Object.isFrozen(initial.cargo)
  ) {
    throw new Error("full configuration snapshot is mutable");
  }
});

Deno.test("legacy activation returns the same selected-thread configuration as responses", () => {
  const configuration = createRustAnalyzerConfigurationState(4);
  const initial = configuration.initializationOptions();
  const activation = configuration.activateProject();
  if (
    activation !== configuration.response([{ section: "rust-analyzer" }])[0]
  ) {
    throw new Error("notification and response do not share the full snapshot");
  }
  assertEquals(activation?.numThreads, 4, "activation lost thread count");
  if (initial !== configuration.initializationOptions()) {
    throw new Error("activation changed historical initialization options");
  }
});

Deno.test("rust-analyzer configuration carries the selected thread count", () => {
  const configuration = createRustAnalyzerConfigurationState(4);
  assertEquals(
    configuration.initializationOptions().numThreads,
    4,
    "lightweight settings did not carry the selected thread count",
  );
  configuration.activateProject();
  assertEquals(
    configuration.response([{ section: "rust-analyzer" }])[0]?.numThreads,
    4,
    "project settings did not carry the selected thread count",
  );
});
