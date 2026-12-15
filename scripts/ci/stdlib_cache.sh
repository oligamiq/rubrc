#!/usr/bin/env bash
set -euo pipefail

ROOT=$(git rev-parse --show-toplevel)
ANALYZER="$ROOT/../rust-analyzer"
LOGS="$ROOT/ci-logs"
mkdir -p "$LOGS"

case "${1:-}" in
  checks)
    rustc -Vv
    cargo -V
    rustc --edition=2024 --test crates/vfs/build.rs -o "$RUNNER_TEMP/vfs-build-script-tests"
    "$RUNNER_TEMP/vfs-build-script-tests"
    rm "$RUNNER_TEMP/vfs-build-script-tests"
    cargo test --locked --manifest-path "$ANALYZER/Cargo.toml" -p parking_lot_core --lib
    cargo test --locked --manifest-path "$ANALYZER/Cargo.toml" -p ide-db -p rust-analyzer --lib semantic_cache
    cargo test --locked --manifest-path "$ANALYZER/Cargo.toml" -p ide-db --lib semantic_cache --features cache-item-trees,cache-codec-bench
    cargo test --locked -p vfs --lib
    deno test --no-lock --allow-read --allow-env \
      page/src/stdlib_cache_test.ts page/src/worker_process/lsp_dispatch_test.ts \
      page/src/startup_coordinator_test.ts page/src/workspace_sync_test.ts
    deno test --no-lock --allow-read --allow-env page/src/startup_measurements_test.ts page/src/startup_sysroot_measurement_test.ts page/src/vfs_memory_measurements_test.ts page/src/lsp_test_api_state_test.ts page/src/vfs_readiness_test.ts
    deno test --no-lock --allow-read --allow-env page/src/sysroot_transfer_timeout_test.ts page/src/sysroot_archive_test.ts page/src/sysroot_archive_store_test.ts
    deno test --no-lock lib/src/compressed_progress_test.ts lib/src/fetch_compressed_stream_test.ts
    node --test scripts/copy_vfs_bindings_test.mjs scripts/finalize_vfs_asset_test.mjs \
      scripts/stdlib_cache_browser_support_test.mjs scripts/startup_measurement_support_test.mjs \
      scripts/startup_runtime_profile_support_test.mjs scripts/ci/restore_optimizer_input_test.mjs \
      scripts/ci/paired_startup_test.mjs scripts/ci/wvl_experiment_test.mjs scripts/ci/optimization_settings_test.mjs
    ;;
  tools|optimizer-tools)
    tools="$RUNNER_TEMP/stdlib-cache-tools"
    mkdir -p "$tools/wvl" "$tools/wasm-tools" "$tools/binaryen"
    download() {
      local url=$1 file=$2 hash=$3
      curl --fail --location --retry 2 --output "$file" "$url"
      printf '%s  %s\n' "$hash" "$file" | sha256sum --check -
    }
    if [[ "$1" == tools ]]; then
      download 'https://github.com/oligamiq/wasi_virt_layer/releases/download/v0.10.0/wasi_virt_layer-cli-x86_64-unknown-linux-gnu.tar.xz' \
        "$tools/wvl.tar.xz" c7bc0f357a1d5e12c8d95b360c377f4801c36085256e4281c444d47d4eaedba6
      tar -xf "$tools/wvl.tar.xz" -C "$tools/wvl" --strip-components=1
      "$tools/wvl/wasi_virt_layer" --version
    fi
    download 'https://github.com/bytecodealliance/wasm-tools/releases/download/v1.252.0/wasm-tools-1.252.0-x86_64-linux.tar.gz' \
      "$tools/wasm-tools.tar.gz" 097b1181d5b2bc3f2ebc44b4e72edf18308902023f1f1483a1a7dc1268ea988d
    download 'https://github.com/WebAssembly/binaryen/releases/download/version_131/binaryen-version_131-x86_64-linux.tar.gz' \
      "$tools/binaryen.tar.gz" b5bf1f0eaf17c63ee588ff7a5954dc8f6ce2c26989051c66f24dfe9ece3e46db
    tar -xf "$tools/wasm-tools.tar.gz" -C "$tools/wasm-tools" --strip-components=1
    tar -xf "$tools/binaryen.tar.gz" -C "$tools/binaryen" --strip-components=1
    printf '%s\n' "$tools/wvl" "$tools/wasm-tools" "$tools/binaryen/bin" >> "$GITHUB_PATH"
    "$tools/wasm-tools/wasm-tools" --version
    "$tools/binaryen/bin/wasm-opt" --version
    if [[ "$1" == optimizer-tools ]]; then exit 0; fi
    if [[ -n "${RUBRC_VFS_INITIAL_HEAP_BYTES:-}" ]]; then
      linker="$(rustc --print sysroot)/lib/rustlib/x86_64-unknown-linux-gnu/bin/rust-lld"
      "$linker" -flavor wasm --help > "$LOGS/vfs-linker-help.txt"
      grep -F -- '--initial-heap=' "$LOGS/vfs-linker-help.txt"
    fi
    sudo apt-get update -qq
    sudo apt-get install -y --no-install-recommends squashfs-tools squashfs-tools-ng
    # Ubuntu 24.04's classic mksquashfs predates the reproducibility/mode flags
    # used by the archive builder. Its existing gensquashfs fallback is supported.
    # Exercise archive generation before spending time on analyzer/VFS builds.
    bun run rust-src:prepare-asset "$RUNNER_TEMP/stdlib-cache-rust-src-check.sqfs"
    ;;
  build|optimize)
    if [[ "$1" == build ]]; then
      export RUSTC
      RUSTC=$(rustup which rustc --toolchain "$RA_TOOLCHAIN")
      {
        git rev-parse HEAD
        git -C "$ANALYZER" rev-parse HEAD
        rustc -Vv
        cargo -V
        node --version
        bun --version
        deno --version
        wasi_virt_layer --version
        wasm-tools --version
        wasm-opt --version
        printf 'VFS_CORE_OPT_LEVEL=%s\n' "${VFS_CORE_OPT_LEVEL:-none}"
        printf 'RUBRC_VFS_INITIAL_HEAP_BYTES=%s\n' "${RUBRC_VFS_INITIAL_HEAP_BYTES:-0}"
        free -h
        df -h .
      } > "$LOGS/build-identity.txt"
      assembly_flags=(--dev)
      shell_features=(--features debug-log)
      if [[ "${RUBRC_OPTIMIZATION_PROFILE:-}" == strong-compatible-v1 ]]; then
        export RUSTFLAGS='-Copt-level=3 -Ccodegen-units=1'
        export RA_WASM_OPT_LEVEL=O3
        export WVL_OPTIMIZATION_PROFILE=max-compatible
        RUBRC_OPT_STAGE=analyzer bun run lsp:build
        assembly_flags=()
        shell_features=()
      else
        RUSTFLAGS='-Copt-level=2 -Ccodegen-units=1' bun run lsp:build
      fi
      if [[ "${RUBRC_SYSROOT_READ_COALESCING:-0}" == 1 ]]; then
        shell_features+=(--features sysroot-read-coalescing)
      elif [[ "${RUBRC_SYSROOT_READ_COALESCING:-0}" != 0 ]]; then
        printf 'Invalid explicit sysroot read coalescing flag\n' >&2; exit 2
      fi
      lock_features=()
      if [[ -n "${RUBRC_MEMORY_LOCK_MODE:-}" ]]; then
        # WVL assigns features by position; these belong before all guest paths.
        node scripts/ci/wvl_experiment.mjs features "$RUBRC_MEMORY_LOCK_MODE" > "$LOGS/vfs-lock-features.txt"
        mapfile -t lock_features < "$LOGS/vfs-lock-features.txt"
        batching=$(node scripts/ci/wvl_experiment.mjs batching "$RUBRC_MEMORY_LOCK_MODE")
        if [[ -n "${WVL_MEMORY_LOCK_BATCHING:-}" && "$WVL_MEMORY_LOCK_BATCHING" != "$batching" ]]; then
          printf 'Memory lock mode and lowering batching setting disagree.\n' >&2
          exit 2
        fi
        export WVL_MEMORY_LOCK_BATCHING="$batching"
      fi
      cargo_lifecycle_features=()
      if [[ -n "${RUBRC_CARGO_LIFECYCLE_FEATURES:-}" ]]; then
        [[ "$RUBRC_CARGO_LIFECYCLE_FEATURES" == 'rustc-worker-entry-reset,workspace-write-mtime' || "$RUBRC_CARGO_LIFECYCLE_FEATURES" == 'rustc-worker-entry-reset,mutable-file-clock' ]] || { printf 'Unsupported Cargo lifecycle feature selection\n' >&2; exit 2; }
        cargo_lifecycle_features=(--features "$RUBRC_CARGO_LIFECYCLE_FEATURES")
      fi
      RUBRC_OPT_STAGE=wvl wasi_virt_layer build -p vfs "${lock_features[@]}" "${cargo_lifecycle_features[@]}" \
        crates/vfs/llvm_opt.wasm crates/vfs/rustc_opt.wasm crates/vfs/lsp_opt.wasm \
        crates/vfs/cargo_opt.wasm vfs-shell \
        "${shell_features[@]}" "${assembly_flags[@]}" --own-memory --vfs-unwind --validate
    else
      [[ "${VFS_CORE_OPT_LEVEL:-}" == O1 ]] || { printf 'Optimizer replay requires O1.\n' >&2; exit 2; }
      { git rev-parse HEAD; wasm-opt --version; wasm-tools --version; free -m; } > "$LOGS/build-identity.txt"
    fi
    wasm-tools validate --features all dist/vfs.core.wasm
    if [[ -n "${GITHUB_ENV:-}" ]]; then
      printf 'ACTUAL_VFS_CORE_OPT_LEVEL=none\nCORE_OPT_FAILED=0\n' >> "$GITHUB_ENV"
    fi
    case "${VFS_CORE_OPT_LEVEL:-none}" in
      none) ;;
      O1|O3|O4)
        optimization_failed=false
        # One bounded trial on the final core: its export ABI remains unchanged,
        # and cache generation below runs this exact optimized module.
        stat -c 'before: %s bytes' dist/vfs.core.wasm > "$LOGS/core-optimization.txt"
        optimizer_unit="rubrc-wasm-opt-${GITHUB_RUN_ID:-$$}-${GITHUB_RUN_ATTEMPT:-1}.service"
        optimizer_deadline=90min
        if [[ "${RUBRC_OPTIMIZATION_PROFILE:-}" == strong-compatible-v1 ]]; then optimizer_deadline=180min; fi
        (
          monitor_started=$SECONDS
          checkpoint_logged=false
          while true; do
            date -u +%FT%TZ
            free -m
            grep -E '^(MemTotal|MemAvailable|SwapTotal|SwapFree|CommitLimit|Committed_AS):' /proc/meminfo
            swapon --show --bytes
            ps -C wasm-opt -o pid,rss,vsz,pcpu,etime || true
            systemctl show "$optimizer_unit" --no-pager \
              -p MemoryCurrent -p MemoryPeak -p MemorySwapCurrent -p Result 2>/dev/null || true
            systemctl show "$optimizer_unit" --no-pager \
              -p MemoryHigh -p MemoryMax -p MemorySwapMax -p LimitAS 2>/dev/null || true
            if (( SECONDS - monitor_started >= 1800 )) && [[ "$checkpoint_logged" == false ]]; then
              printf 'Optimizer passed the 30-minute progress checkpoint; continuing within the %s emergency deadline.\n' "$optimizer_deadline"
              checkpoint_logged=true
            fi
            sleep 15
          done
        ) &
        monitor_pid=$!
        trap 'sudo systemctl stop "$optimizer_unit" 2>/dev/null || true; kill "$monitor_pid" 2>/dev/null || true' EXIT
        # Recheck using all RAM available to the standard runner. Do not impose
        # the previous 11 GiB throttle / 12 GiB cap or an address-space cap.
        # Use the host's existing swap as well, and prefer the optimizer if global OOM occurs.
        if sudo systemd-run --unit="$optimizer_unit" --wait --pipe --collect \
            --uid="$(id -u)" --gid="$(id -g)" --working-directory="$ROOT" \
            --setenv="PATH=$PATH" --setenv=BINARYEN_CORES=1 --setenv=RUBRC_OPT_STAGE=final-core \
            --property=MemoryAccounting=yes --property=MemoryHigh=infinity \
            --property=MemoryMax=infinity --property=MemorySwapMax=infinity \
            --property=LimitAS=infinity --property=LimitCORE=0 \
            --property=OOMScoreAdjust=500 --property=OOMPolicy=kill \
            --property="RuntimeMaxSec=$optimizer_deadline" --property=TimeoutStopSec=30s \
            /usr/bin/time -v -o "$LOGS/core-optimization-time.txt" \
            wasm-opt "-${VFS_CORE_OPT_LEVEL}" --enable-threads --enable-bulk-memory \
            --enable-reference-types --enable-exception-handling --enable-simd \
            --enable-multivalue --enable-mutable-globals --enable-sign-ext \
            --enable-nontrapping-float-to-int --enable-extended-const \
            dist/vfs.core.wasm -o dist/vfs.core.optimized.wasm \
            && wasm-tools validate --features all dist/vfs.core.optimized.wasm; then
          mv dist/vfs.core.optimized.wasm dist/vfs.core.wasm
          printf 'optimization applied\n' >> "$LOGS/core-optimization.txt"
          if [[ -n "${GITHUB_ENV:-}" ]]; then printf 'ACTUAL_VFS_CORE_OPT_LEVEL=%s\n' "$VFS_CORE_OPT_LEVEL" >> "$GITHUB_ENV"; fi
        else
          optimization_failed=true
          rm -f dist/vfs.core.optimized.wasm
          printf 'optimization failed; original validated core retained\n' >> "$LOGS/core-optimization.txt"
          if [[ -n "${GITHUB_ENV:-}" ]]; then printf 'CORE_OPT_FAILED=1\n' >> "$GITHUB_ENV"; fi
        fi
        kill "$monitor_pid" 2>/dev/null || true
        wait "$monitor_pid" 2>/dev/null || true
        trap - EXIT
        stat -c 'after: %s bytes' dist/vfs.core.wasm >> "$LOGS/core-optimization.txt"
        # Keep the outcome and termination report in the longer-lived job log,
        # not only in the one-day diagnostic artifact.
        cat "$LOGS/core-optimization.txt"
        if [[ -f "$LOGS/core-optimization-time.txt" ]]; then
          cat "$LOGS/core-optimization-time.txt"
        fi
        if [[ "${RUBRC_OPTIMIZATION_PROFILE:-}" == strong-compatible-v1 && "$optimization_failed" == true ]]; then
          printf 'Strong comparison requires successful final optimization; stopping before cache generation.\n' >&2
          exit 1
        fi
        ;;
      *) printf 'Unsupported VFS_CORE_OPT_LEVEL\n' >&2; exit 2 ;;
    esac
    if [[ "$1" == optimize ]]; then exit 0; fi
    node scripts/copy_vfs_bindings.mjs
    bun install --cwd page/src/worker_process/vfs_bindings
    # Keep the small generated adapter as a diagnostic, never the WASM payload.
    cp page/src/worker_process/vfs_bindings/vfs.js "$LOGS/generated-vfs-bindings.txt"
    sha256sum crates/vfs/lsp_opt.wasm dist/vfs.core.wasm \
      page/src/worker_process/vfs_bindings/vfs.core.wasm > "$LOGS/artifact-sha256.txt"
    sha256sum crates/vfs/llvm_opt.wasm crates/vfs/rustc_opt.wasm crates/vfs/cargo_opt.wasm >> "$LOGS/artifact-sha256.txt"
    bun run std-cache:generate target/std.salsa
    VITE_RUBRC_LSP_TEST=1 VITE_RUBRC_STD_CACHE_COMPARE=1 bun run --cwd page build
    VFS_BROTLI_QUALITY=1 bun run vfs:prepare:prod
    bun run rust-src:prepare-asset
    bun run std-cache:prepare-asset target/std.salsa page/dist
    sha256sum target/std.salsa >> "$LOGS/artifact-sha256.txt"
    ;;
  browser)
    bunx puppeteer browsers install chrome
    RUBRC_STDLIB_RUNS=3 RUBRC_STDLIB_TIMEOUT_MS=360000 \
      node scripts/stdlib_cache_browser_test.mjs
    ;;
  measure)
    {
      lscpu
      free -m
      swapon --show --bytes
    } | tee "$LOGS/measurement-environment.txt"
    # Keep process RSS alongside capacity metadata for the initial-heap trial.
    if [[ -n "${RUBRC_VFS_INITIAL_HEAP_BYTES:-}" ]]; then
      export RUBRC_RUNTIME_PROFILE=memory
    fi
    bunx puppeteer browsers install chrome
    RUBRC_MEASURE_PROFILE=normal node scripts/measure_startup_device.mjs
    RUBRC_MEASURE_PROFILE=constrained node scripts/measure_startup_device.mjs
    ;;
  profile)
    [[ "${GITHUB_ACTIONS:-}" == true ]] || { printf 'Runtime profiling requires a hosted CI runner.\n' >&2; exit 2; }
    bunx puppeteer browsers install chrome
    status=0
    for mode in cpu memory; do
      RUBRC_RUNTIME_PROFILE="$mode" RUBRC_MEASURE_PROFILE=normal \
        RUBRC_MEASURE_OUTPUT="$LOGS/profile-$mode" \
        timeout --kill-after=30s 25m node scripts/measure_startup_device.mjs || status=1
    done
    exit "$status"
    ;;
  *)
    printf 'Usage: %s {checks|tools|optimizer-tools|build|optimize|browser|measure|profile}\n' "$0" >&2
    exit 2
    ;;
esac
