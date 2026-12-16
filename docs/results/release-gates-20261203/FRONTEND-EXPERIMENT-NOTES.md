# Frontend experiment preparation

2026-12-03 JST. Created detached disposable worktree .worktrees/release-startup-20261203 at9b27567d (git worktree add exit0), preserving unrelated main-tree dirty wasm/generated adapters. Node resolves local Vite and TypeScript; bun/deno absent. Avoid unnecessarily installing runtimes: Vite Node CLI may build.

Important ABI caveat: committed vfs.js differs from dirty version in trampoline0/1 ChildProcess.requestEnd vs Terminal.terminalWrite order, and committed memory_limits.ts has1028pages whereas coherent candidate uses512MiB. Cannot blindly rebuild frontend against committed generated adapter or overwrite main-tree dirty inputs. Need obtain matching adapter from producing build checkpoint or prove import mapping against retained core. Prior built preview is self-contained and coherent.

Read-only inspection of verified ON preview confirms bundled host trace at every selected call in both thread_spawn-DVPAiBeQ.js and util_cmd-CKvJJ6V2.js. Main index-UPanYOVB.js contains singleProjectInitialization/sysrootsReady selection. Do not mutate the original preview or claim a patched bundle is the same production build; any exploratory bundle intervention must be copied, exact-match/hash guarded, and followed by source build verification.

Public Cargo probe running bash-a7c44823f3c34eeb, scripts/ci/probe_public_cargo.mjs, output public-cargo-probe/result.json. Uses actual editor keyboard/target chooser/Compile and Run, no privateAPI; initial+unchanged exploratory runs. Not accepted as final regression benchmark (no VFSack/runtime instrumentation, viewport rollover/capture limitations). Collect after completion. Public completion timeout is independent of Cargo and not used to block this probe.
