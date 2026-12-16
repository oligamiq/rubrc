#!/usr/bin/env bash
# Keep WVL's temporary Cargo feature edits and generated files outside the checkout's sources.
set -euo pipefail
root=$(pwd -P)
: "${WVL_ROOT:?Set WVL_ROOT to the pinned wasi_virt_layer checkout}"
wvl=$(realpath "$WVL_ROOT")
[[ $(git -C "$wvl" rev-parse HEAD) == "$(<.github/stdlib-cache-wvl-revision)" ]] || { echo 'Wrong WVL revision' >&2; exit 1; }
cli="$wvl/target/release/wasi_virt_layer"
[[ -x $cli ]] || { echo 'Build the pinned WVL CLI first' >&2; exit 1; }
export RUSTUP_TOOLCHAIN=${RUSTUP_TOOLCHAIN:-nightly}
export RUSTC="$(rustup which rustc)" RUBRC_VFS_INITIAL_HEAP_BYTES=536870912
export CARGO_BUILD_JOBS=${CARGO_BUILD_JOBS:-2} RUSTFLAGS='-Copt-level=3 -Ccodegen-units=1'
mkdir -p target/vfs-pair
stage=$(mktemp -d "$root/target/vfs-pair/build.XXXXXXXX")
export TMPDIR="$stage/tmp"
mkdir "$TMPDIR"
# Copy only versioned build inputs, including working tree edits. Never modify the originals.
git ls-files -z -- Cargo.toml Cargo.lock crates vendor .github/stdlib-cache-wvl-revision | tar --null -T - -cf - | tar -C "$stage" -xf -
if [[ -n ${RUBRC_LSP_WASM:-} ]]; then cp "$RUBRC_LSP_WASM" "$stage/crates/vfs/lsp_opt.wasm"; fi
cargo build --locked -p rubrc-wasm-inspect
(
  cd "$stage"
  sha256sum crates/vfs/{llvm,rustc,lsp,cargo}_opt.wasm > guests.sha256
  node "$root/scripts/ci/wvl_experiment.mjs" configure "$wvl" batching-on
  for mode in single multi; do
    export WVL_MEMORY_LOCK_BATCHING=off
    features=()
    if [[ $mode == single ]]; then
      export WVL_MEMORY_LOCK_BATCHING=on
      features=(--features waiter-aware-memory-lock)
    fi
    sha256sum -c guests.sha256
    "$cli" build -t "$mode" -p vfs "${features[@]}" --features rustc-worker-entry-reset,mutable-file-clock \
      crates/vfs/llvm_opt.wasm crates/vfs/rustc_opt.wasm crates/vfs/lsp_opt.wasm crates/vfs/cargo_opt.wasm \
      vfs-shell --features sysroot-read-coalescing --dev --own-memory --vfs-unwind --validate --out-dir "$stage/$mode"
    wasm-tools validate --features all "$mode/vfs.core.wasm"
    "$root/target/debug/rubrc-wasm-inspect" --memory-layout "$mode" "$mode/vfs.core.wasm" > "$mode/memories.json"
    sha256sum "$mode/vfs.core.wasm"
  done
  for file in vfs.js thread_spawn.ts worker_background_worker.ts; do cmp "single/$file" "multi/$file"; done
  for file in thread_spawn.ts worker_background_worker.ts; do cmp "single/$file" "$root/page/src/worker_process/vfs_bindings/$file"; done
)
# Only select a pair after both modes pass all checks.
printf '%s\n' "$stage" > target/vfs-pair/current
