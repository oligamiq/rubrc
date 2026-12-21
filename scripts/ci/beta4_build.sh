#!/usr/bin/env bash
# New production pair only, never the intermediate native-exit-only experiment.
set -euo pipefail
[[ ${GITHUB_ACTIONS:-} == true && ${RUBRC_HOSTED_MULTI:-} == 1 && ${GITHUB_SHA:-} == "$(git rev-parse HEAD)" ]]
export RUBRC_NATIVE_EXIT=1 RUBRC_PAIR_SELECT=0 RUBRC_LIFECYCLE=b
[[ $(node scripts/ci/wvl_experiment.mjs lifecycle) == b ]]
[[ ! -e target/vfs-pair/current && ! -e beta3 && ! -e beta4 && ! -e inputs.json ]]
root=$(pwd -P)
export WVL_ROOT=$(realpath ../wasi_virt_layer)
[[ $(git -C "$WVL_ROOT" rev-parse HEAD) == "$(<.github/stdlib-cache-wvl-revision)" ]]
[[ $(git -C ../rust-analyzer rev-parse HEAD) == "$(<.github/stdlib-cache-analyzer-revision)" ]]
[[ $(rustc -Vv | sed -n 's/^commit-hash: //p') == 2c3183f9cef74f42992e26affac98c07c2e24ac2 ]]
rustc -Vv; node -v; deno --version; bun -v; wasm-opt --version; wasm-tools --version; df -h .
# Exercise the same patch in an independent checkout; never edit WVL_ROOT.
checks=$(mktemp -d "$root/target-checks.XXXXXXXX")
git clone --local --no-checkout "$WVL_ROOT" "$checks/pin"
(
  cd "$checks/pin"
  git checkout --detach "$(<"$root/.github/stdlib-cache-wvl-revision")"
  git apply --check "$root/scripts/ci/wvl_native_exit.patch"
  git apply "$root/scripts/ci/wvl_native_exit.patch"
  cargo test --locked -p wasi_virt_layer-cli --test guest_bounds --test guest_drain --test native_exit
  RUBRC_GUEST_DIR="$root/crates/vfs" cargo test --locked -p wasi_virt_layer-cli --test native_exit actual_rubrc_inputs_validate -- --ignored --exact --nocapture
)
if [[ ${BETA4_MODE:?} == beta4-preflight ]]; then
  cargo test --locked -p vfs-shell --features sysroot-read-coalescing
fi
node scripts/ci/beta4_inputs.mjs download
bun install --cwd page/src/worker_process/vfs_bindings --frozen-lockfile
bun run shell:build
# The historical bundled analyzer cannot generate its own cache. Use the
# repository's pinned cache-capable analyzer for both the candidate and cache.
mkdir -p target
export RUBRC_LSP_WASM=$root/target/beta4-lsp.wasm
(
  cd ../rust-analyzer
  git rev-parse HEAD
  export RUSTFLAGS='-Copt-level=3 -Ccodegen-units=1 -Cpanic=unwind -Ctarget-feature=+exception-handling -Cllvm-args=-wasm-use-legacy-eh=false'
  cargo build --locked -Zbuild-std=std,panic_unwind -p rust-analyzer --release --target wasm32-wasip1-threads
  raw=target/wasm32-wasip1-threads/release/rust-analyzer.wasm
  wasm-tools validate --features all "$raw"
  wasm-opt -O3 "$raw" -o "$RUBRC_LSP_WASM"
  wasm-tools validate --features all "$RUBRC_LSP_WASM"
)
sha256sum "$RUBRC_LSP_WASM" scripts/ci/wvl_native_exit.patch page/public/shell-guest.wasm
bash scripts/build_vfs_pair.sh | tee ci-logs/pair.log
stage=$(sed -n 's/^stage=//p' ci-logs/pair.log)
[[ $stage == "$root"/target/vfs-pair/build.* && ! -e target/vfs-pair/current ]]
[[ $(sed -n 's/^lifecycle=//p' ci-logs/pair.log) == b ]]
cmp "$RUBRC_LSP_WASM" "$stage/crates/vfs/lsp_opt.wasm"
cp "$stage/guests.sha256" "$stage/lifecycle-inputs.txt" ci-logs/
for mode in single multi; do
  wasm-tools validate --features all "$stage/$mode/vfs.core.wasm"
  cp "$stage/$mode/memories.json" "ci-logs/$mode-memory.json"
  grep -Fq '[static]child-process.guest-drain' "$stage/$mode/vfs.js"
done
node scripts/ci/guest_random_buffers.mjs "$stage/multi" | tee ci-logs/random.json
cache=$(mktemp -d "$root/target/b4-cache.XXXXXXXX")
git archive HEAD scripts lib page package.json | tar -C "$cache" -xf -
bindings=page/src/worker_process/vfs_bindings
[[ $(realpath "$cache/$bindings") == "$cache/$bindings" ]]
VFS_BINDINGS_SOURCE_DIR="$stage/single" VFS_BINDINGS_TARGET_DIR="$cache/$bindings" node scripts/copy_vfs_bindings.mjs
for dir in . page "$bindings"; do ln -s "$root/$dir/node_modules" "$cache/$dir/node_modules"; done
(
  cd "$cache"
  deno run --no-lock -A scripts/generate_std_cache.ts std.salsa
  deno run --no-lock -A scripts/prepare_rust_src_asset.ts assets/rust-src.sqfs
  deno run --no-lock --allow-read --allow-write scripts/prepare_std_cache_asset.ts std.salsa assets
  sha256sum std.salsa assets/*
  cp .rubrc-cache/sysroot/rust_wasm/v0.2.1/wasm32-wasip1.tar.br "$root/target.vfsbr"
)
export BUILD_EPOCH=$(date +%s) SOURCE_SHA=$GITHUB_SHA NODE_ENV=production RUBRC_VFS_PAIR=1 VITE_RUBRC_RA_SINGLE_PROJECT_INIT=1
export VITE_RUBRC_MEASUREMENT_TRACE=0 VITE_RUBRC_LSP_TEST=0 VITE_RUBRC_SHELL_KILL=1 VITE_RUBRC_STD_CACHE_AUDIT=0 VITE_RUBRC_STD_CACHE_COMPARE=0 VITE_RUBRC_RA_DEFER_INITIAL_DOCUMENT=0 VITE_RUBRC_SYSROOT_BASE64=0 VITE_RUBRC_BOUNDED_CORE_BROTLI=0
ui=$(mktemp -d "$root/target/b4-ui.XXXXXXXX")
git archive HEAD page lib scripts package.json | tar -C "$ui" -xf -
for dir in . page "$bindings"; do ln -s "$root/$dir/node_modules" "$ui/$dir/node_modules"; done
mkdir -p "$ui/target/vfs-pair"
printf '%s\n' "$stage" > "$ui/target/vfs-pair/current"
cp page/public/shell-guest.wasm "$ui/page/public/"
if [[ ${BETA4_MODE:?} == beta4-child ]]; then
  node scripts/ci/beta4_child_diagnostic.mjs "$ui" prepare
fi
(cd "$ui"; node node_modules/vite/bin/vite.js build page)
cp -r "$ui/page/dist" beta4
cp -r beta3/{v1,_headers} "$cache"/assets/* beta4/
VFS_BROTLI_QUALITY=4 node scripts/prepare-vfs-asset.mjs beta4
node scripts/ci/beta4_inputs.mjs build "$stage"
node scripts/verify-vfs-asset.mjs beta4
node scripts/ci/beta4_inputs.mjs verify inputs.json
cp inputs.json ci-logs/
if [[ $BETA4_MODE == beta4-child ]]; then
  bunx puppeteer browsers install chrome
  node scripts/ci/beta4_child_diagnostic.mjs "$ui"
  exit 0
fi
if [[ $BETA4_MODE == beta4-preflight ]]; then
  bunx puppeteer browsers install chrome
  node --input-type=module - <<'NODE'
import fs from 'node:fs';
import {visit} from './scripts/ci/beta4_ui.mjs';
const inputs=JSON.parse(fs.readFileSync('inputs.json'));
const archive=fs.readFileSync('target.vfsbr');
for(const mode of ['multi','single','multi']){
  await visit({root:process.cwd()+'/beta4',archive,core:inputs.beta4.meta.coreSha256ByMode[mode],
    mode,version:'beta4',iteration:-1,command:'interrupt',
    save:row=>fs.appendFileSync('ci-logs/child-results.jsonl',JSON.stringify(row)+'\n')});
}
NODE
fi
tar -cf beta4-pair.tar beta3 beta4 target.vfsbr inputs.json
sha256sum beta4-pair.tar | tee ci-logs/bundle.sha256
df -h .
