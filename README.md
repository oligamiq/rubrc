# Rubrc

Run **Cargo, rustc, and your Rust program directly in the browser** with WebAssembly. No local Rust installation is required.

[**Try Rubrc**](https://rubrc.pages.dev/) · [v2.0.0-beta.2 on GitHub Releases](https://github.com/oligamiq/rubrc/releases/tag/v2.0.0-beta.2) · [Release notes](RELEASE.md) · [Legacy v1](https://rubrc.pages.dev/v1/)

Rubrc is a pre-release. Start with a project that has no external dependencies or procedural macros.

## Run your first Rust program

1. Open the [live demo](https://rubrc.pages.dev/) and edit `/src/main.rs` in the browser.
2. Wait for `Sysroot 'wasm32-wasip1' loaded successfully` and the `/ $` prompt.
3. Type `cargo r` (short for `cargo run`) or click **Compile and Run**. The terminal shows Cargo's progress, your program's output, and then the prompt again.

> [!NOTE]
> **Builds and runs are slower while rust-analyzer initializes.** You can run Cargo as soon as the sysroot loads. For the fastest runs, wait for editor initialization to finish.
>
> sysroot の読み込み後、すぐに `cargo r` を実行できます。ただし、**rust-analyzer の初期化中はビルド・実行に時間がかかります。** 速度を優先する場合は初期化が終わるまでお待ちください。

## How fast is `cargo r`?

Compared with the July demo, **the first run took 11.6% less time** and **an unchanged rerun took 65.0% less time** in our test.

| `cargo r` after startup | [July demo](https://4c9e1988.rubrc.pages.dev/) | [v2.0.0-beta.2](https://757d4981.rubrc.pages.dev/) | Time saved |
|---|---:|---:|---:|
| First build and run | 6.72 s | **5.94 s** | 11.6% |
| Run again without edits | 1.23 s | **0.43 s** | 65.0% |
| Edit the source and run | Previous output | **1.45 s** | — |
| Run again after that build | Not tested | **0.38 s** | — |

We measured from pressing Enter to seeing the correct output and the next prompt, **after initialization**. Each value is the median of three fresh Chrome 150 sessions on the same Linux machine, using the same dependency-free Rust program. First-run times varied: beta.2 ranged from 4.25 to 7.10 seconds.

After the edit, the July demo returned the previous result in all three sessions, so we stopped those sessions and did not count stale output as a successful run. Beta.2 rebuilt and returned the correct result every time. [See individual timings and methodology](https://github.com/oligamiq/rubrc/releases/tag/v2.0.0-beta.2).

**What changed?** The Wasm runtime groups eligible memory accesses under one lock instead of taking a lock for each access. The virtual filesystem updates modification times when file contents change, so Cargo can rebuild edited code and reuse unchanged builds. Rubrc also reads the sysroot archive in 64 KiB chunks and fetches the editor cache in parallel with filesystem startup, letting Cargo start before the editor finishes indexing.

初期化完了後の `cargo r` は、7月の公開版と比べて初回は **6.72秒 → 5.94秒**、変更なしの再実行は **1.23秒 → 0.43秒** でした。編集後、旧版では3回とも変更前の結果が返ったため、短縮率は算出していません。

## Features

- **Embedded Toolchain**: Run WebAssembly builds of `rustc`, Cargo, `clang`, and `llvm` directly inside the browser.
- **Cargo Support**: Basic library support is available (Note: external dependencies and procedural macros are currently unsupported).
- **Monaco-based Rust Editor**: Includes an embedded `rust-analyzer` language server for LSP functionality and diagnostics. Changes in the editor are synchronized into the virtual filesystem at `/src/main.rs`.
- **Advanced Terminal**: `xterm.js` terminal supporting pipes, multiple sessions, panels, and terminal paste support (Ctrl+V).
- **Custom VFS & Browser Bridge**: A Rust-based Virtual File System bridges the gap to the web. Includes a native `download` command to extract files from the VFS to your local machine, and supports dynamic target sysroot loading.

## Supported Targets
Executable files can currently be generated for the following tested targets:
- `wasm32-wasip1`
- `x86_64-unknown-linux-musl`

*Note: Other targets are known to fail during the linking process.*

## Usage Examples

- **rustc**: `rustc main.rs` *(Note: the embedded `rustc` command automatically appends `--sysroot /sysroot` unless explicitly provided).*
- **cargo**: `cargo build` to build, or `cargo r` to build and run.
- **clang/llvm**: `clang file.c`
- **download**: `download /path/to/file` (Downloads a file from Rubrc's virtual filesystem to the browser. Directory downloads are not currently supported.)

## Architecture

Rubrc runs a WebAssembly-hosted Rust toolchain inside a browser worker. The frontend is a SolidJS application containing a Monaco-based Rust editor and xterm.js terminal interface.

The browser UI communicates with the worker through generated VFS bindings, SharedObject-based proxies, and an LSP transport. Browser-specific operations, including file downloads and additional sysroot loading, are handled through a narrow host bridge (e.g., `call_unknown_fn`).

The backend runtime is assembled with `wasi_virt_layer` from several embedded Wasm modules:
- **`vfs`**: Tool dispatch, virtual filesystem integration, module memory access, and browser host bridging.
- **`vfs-shell`**: Terminal sessions, shell parsing, pipes, and common shell commands.
- **Embedded Tools**: `rustc_opt`, `cargo_opt`, `llvm_opt`, and `lsp_opt` (rust-analyzer).

These modules are invoked directly by the VFS runtime instead of being launched as ordinary OS subprocesses. They retain separate Wasm memory spaces where required, and module boundaries use scalar arguments and explicit memory copies.

## Limitations & Known Issues

- **No OS Subprocesses**: There is no general OS subprocess model; toolchain commands are directly dispatched Wasm modules.
- **Serialized Execution**: While multiple terminal sessions are supported, compiler and Cargo invocations are currently serialized internally (via `CARGO_RUN_LOCK` and `RUSTC_RUN_LOCK`).
- **Singleton Language Server**: A single embedded rust-analyzer instance serves the Monaco editor. Starting another instance from the shell is prevented while the editor's language server is active.
- **Adaptive rust-analyzer parallelism**: The browser passes a conservative, capped `rust-analyzer.numThreads` value derived from `navigator.hardwareConcurrency`; unavailable or single-core environments retain the one-thread fallback. This is separate from the VFS virtual thread pool.
- **Stability Issues**: Commands still occasionally throw errors that can render the session unusable.
- **Performance**: Timings depend on your browser, hardware, cache state, and project. The benchmark above excludes page load and toolchain initialization.

## Public demo and `main`

The demo is deployed separately. Merging into `main` or passing CI does not publish a new build. Check the [live build metadata](https://rubrc.pages.dev/rubrc-version.json) for the deployed version, source commit, and Wasm core hash.

公開版の更新と `main` へのマージは別です。配信中のバージョンやコミットは[ビルド情報](https://rubrc.pages.dev/rubrc-version.json)で確認できます。

The [memory-lock verification guide](verification/CI.md) documents the pinned source, scope, evidence, and limitations. The `Memory lock verification gate` check runs on every pull request targeting `main` (including documentation-only changes), without path filters. It is a bounded regression gate, not a full application proof.

Before changing startup or benchmarking Cargo, see the [regression checklist and offline audit (日本語)](docs/STARTUP-CARGO-CHECKLIST.md). It covers cache failures, artifact checks and fair comparisons with the deployed demo.

## Building and Running

> [!WARNING]
> This project requires `Cross-Origin-Opener-Policy` (COOP) and `Cross-Origin-Embedder-Policy` (COEP) headers to function correctly. You must run it on a properly configured server.

**Prerequisites**: 
- [Bun](https://bun.sh/) and [Cargo](https://rustup.rs/) installed.
- The `wasi_virt_layer` CLI installed.
- A working `node` environment.
- Required prebuilt Wasm assets (`llvm_opt.wasm`, `rustc_opt.wasm`, `lsp_opt.wasm`, `cargo_opt.wasm`) present in `crates/vfs/`.

1. **Install dependencies**:
   ```bash
   bun install
   ```
2. **Compose VFS & Generate Bindings**:
   Compose the VFS runtime with the prebuilt toolchain modules and generate the TypeScript bindings used by the browser worker:
   ```bash
   bun run vfs:build
   ```
3. **Build the Application**:
   ```bash
   bun run build          # Development build (includes debug logging)
   bun run build:prod     # Production build
   ```

## Special Thanks

### Projects
- [rubri](https://github.com/LyonSyonII/rubri) by [LyonSyonII](https://github.com/LyonSyonII) - Used initially to run on the browser.
- [browser_wasi_shim](https://github.com/bjorn3/browser_wasi_shim) by [bjorn3](https://github.com/bjorn3)
- [browser_wasi_shim-threads](https://github.com/bjorn3/browser_wasi_shim/tree/main/threads#README) by [oligamiq](https://github.com/oligamiq)
- [rust_wasm](https://github.com/oligamiq/rust_wasm) by [oligamiq](https://github.com/oligamiq)

### People
- [bjorn3](https://github.com/bjorn3) - Created the foundation for compiling Rustc to WASI and managing linker relations.
- [oligamiq](https://github.com/oligamiq) - Created Rustc compiled with LLVM Backend to WASI.
- [whitequark](https://github.com/whitequark) - Created the LLVM to WASI.
- [rust-lang](https://github.com/rust-lang) - Created the Rust language.

## Funding
The core projects that this project depends on are all maintained by me (the author), including `browser_wasi_shim-threads`, `rust_wasm`, `shared-object`, and `toolchain-for-building-rustc`. I enabled the LLVM backend for rustc, and ultimately, I aim to make rustc executable in browsers that support WASM and allow cargo to run seamlessly on the web.

If you like or want to use this series of projects, I would appreciate it if you could contribute financially via the sponsor button or Buy Me a Coffee:

<a href="https://buymeacoffee.com/oligami" target="_blank"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me A Coffee" style="height: 40px !important;width: 145px !important;" ></a>

## License
This project is licensed under the MIT OR Apache-2.0 License.
