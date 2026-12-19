#!/usr/bin/env bash
# One private pair on an ephemeral runner. Never select, deploy or reuse a run.
set -euo pipefail
[[ ${GITHUB_ACTIONS:-} == true && ${RUBRC_HOSTED_MULTI:-} == 1 ]]
[[ $(git rev-parse HEAD) == "$GITHUB_SHA" ]]
export RUBRC_NATIVE_EXIT=1 RUBRC_PAIR_SELECT=0
[[ $(RUBRC_LIFECYCLE=b node scripts/ci/wvl_experiment.mjs lifecycle) == b ]]
root=$PWD
logs=$root/ci-logs
out=docs/results/guest-lifecycle-20261217
work=$root/target/hosted-multi
[[ ! -e target/vfs-pair/current ]]
if [[ $1 == measure ]]; then
  [[ $(<"$work/verified") == "$GITHUB_SHA" && ! -e $logs/formal ]]
  off=$(<"$work/off.dist")
  b=$(<"$work/b.dist")
  node "$out/blocks-27.mjs" "$off" "$b" multi "$logs/formal" 160 || {
    status=$?
    for arm in off b; do
      node scripts/ci/guest_symbols.mjs "$(<"$work/$arm.stage")" > "$logs/$arm-symbols.json" || echo "No verified $arm symbols" >&2
    done
    exit "$status"
  }
  node "$out/measure-30.mjs" "$logs/formal/multi.summary.json" "$logs/formal/multi.jsonl" > "$logs/intervals.md"
  sha256sum "$logs/formal/"* "$logs/intervals.md"
  exit 0
fi
[[ $1 == build ]]
mkdir -p target
mkdir "$work"
date -Is; df -h .; free -h; nproc; uname -a
rustc -Vv; cargo -V; wasm-tools --version; wasm-opt --version; node -v; bun -v; deno --version
[[ $(rustc -Vv | sed -n 's/^commit-hash: //p') == 2c3183f9cef74f42992e26affac98c07c2e24ac2 ]]
export WVL_ROOT=$(realpath ../wasi_virt_layer)
[[ $(git -C "$WVL_ROOT" rev-parse HEAD) == "$(<.github/stdlib-cache-wvl-revision)" ]]
[[ $(git -C ../rust-analyzer rev-parse HEAD) == "$(<.github/stdlib-cache-analyzer-revision)" ]]
printf '%s\n' "$GITHUB_SHA" "$(<.github/stdlib-cache-analyzer-revision)" "$(<.github/stdlib-cache-wvl-revision)" > "$logs/revisions.txt"
node --test scripts/guest_lifecycle_bench_test.mjs
bun install --cwd page/src/worker_process/vfs_bindings --frozen-lockfile
bun run shell:build
export RUBRC_LSP_WASM=$work/lsp_opt.wasm
(
  cd ../rust-analyzer
  export RUSTFLAGS='-Copt-level=3 -Ccodegen-units=1 -Cpanic=unwind -Ctarget-feature=+exception-handling -Cllvm-args=-wasm-use-legacy-eh=false'
  cargo build --locked -Zbuild-std=std,panic_unwind -p rust-analyzer --release --target wasm32-wasip1-threads
  raw=target/wasm32-wasip1-threads/release/rust-analyzer.wasm
  wasm-tools validate --features all "$raw"
  wasm-opt -O3 "$raw" -o "$RUBRC_LSP_WASM"
  wasm-tools validate --features all "$RUBRC_LSP_WASM"
)
sha256sum "$RUBRC_LSP_WASM" page/public/shell-guest.wasm scripts/ci/wvl_native_exit.patch scripts/guest_lifecycle_bench.mjs
for arm in off b; do
  date -Is; df -h .
  RUBRC_LIFECYCLE=$arm bash scripts/build_vfs_pair.sh | tee "$work/$arm.build"
  stage=$(sed -n 's/^stage=//p' "$work/$arm.build")
  [[ $stage == "$root"/target/vfs-pair/build.* && ! -e target/vfs-pair/current ]]
  printf '%s\n' "$stage" > "$work/$arm.stage"
  cp "$stage/guests.sha256" "$logs/$arm-guests.sha256"
  cp "$stage/multi/memories.json" "$logs/$arm-memories.json"
  cmp "$RUBRC_LSP_WASM" "$stage/crates/vfs/lsp_opt.wasm"
  node scripts/ci/guest_random_buffers.mjs "$stage/multi" | tee "$logs/$arm-random.json"
  node --input-type=module - "$stage/multi/vfs.core.wasm" "$arm" <<'JS'
import fs from 'node:fs';
import assert from 'node:assert/strict';
const core=new WebAssembly.Module(fs.readFileSync(process.argv[2]));
const drains=WebAssembly.Module.imports(core).filter(i=>i.name.includes('guest-drain'));
console.log(process.argv[3], 'drain imports', drains.length);
assert.equal(drains.length, Number(process.argv[3]==='b'));
JS
done
cmp "$logs/off-guests.sha256" "$logs/b-guests.sha256"
# Generate the cache with precisely the off core, under a disposable archive only.
cache=$(mktemp -d "$work/cache.XXXXXXXX")
git archive HEAD scripts lib page package.json | tar -C "$cache" -xf -
bindings=page/src/worker_process/vfs_bindings
[[ $(realpath "$cache/$bindings") == "$cache/$bindings" ]]
VFS_BINDINGS_SOURCE_DIR="$(<"$work/off.stage")/single" VFS_BINDINGS_TARGET_DIR="$cache/$bindings" node scripts/copy_vfs_bindings.mjs
for dir in . page "$bindings"; do ln -s "$root/$dir/node_modules" "$cache/$dir/node_modules"; done
archive=.rubrc-cache/sysroot/rust_wasm/v0.2.1/wasm32-wasip1.tar.br
(
  cd "$cache"
  deno run --no-lock -A scripts/generate_std_cache.ts std.salsa
  deno run --no-lock -A scripts/prepare_rust_src_asset.ts assets/rust-src.sqfs
  deno run --no-lock --allow-read --allow-write scripts/prepare_std_cache_asset.ts std.salsa assets
  sha256sum std.salsa assets/*
  printf '%s  %s\n' bf29ba33cbf6267c10a1c1838edfff76d19750287159adfa08ab308db922bfdb "$archive" | sha256sum -c -
)
mkdir -p "$(dirname "$archive")"
ln "$cache/$archive" "$archive"
for arm in off b; do
  stage=$(<"$work/$arm.stage")
  bash scripts/fixtures/guest_lifecycle/frontend.sh "$stage/single" "$stage/multi" "$cache/assets" | tee "$work/$arm.ui"
  tail -1 "$work/$arm.ui" > "$work/$arm.dist"
  cp "$(<"$work/$arm.dist")/multi.inputs" "$logs/$arm.inputs"
done
node "$out/blocks-27.mjs" "$(<"$work/off.dist")" "$(<"$work/b.dist")" multi "$work/preflight" 0
for arm in off b; do
  file="$logs/isolated-$arm.jsonl"
  node scripts/guest_exit_kill_browser_test.mjs "$(<"$work/$arm.dist")" multi isolated > "$file"
  node --input-type=module - "$file" <<'JS'
import fs from 'node:fs';
import assert from 'node:assert/strict';
const rows=fs.readFileSync(process.argv[2],'utf8').trim().split('\n').map(s=>JSON.parse(s));
const ready=rows.find(r=>r.event==='ready');
assert.equal(ready.memory,'Wasm memory: multi (6 shared)');
const cache=rows.filter(r=>r.event==='console' && r.text.startsWith('[stdlib-cache]'));
assert.equal(cache.length,3);
assert.match(cache[0].text,/^\[stdlib-cache\] loaded: .*audit_enabled=false image_validation=true$/);
assert.match(cache[1].text,/merge_prepared: moved_source_root_files=0$/);
assert.match(cache[2].text,/merged: moved_source_root_files=0 activation_ms=\d+$/);
assert.ok(rows.indexOf(cache[2])<rows.indexOf(ready));
assert.equal(rows.filter(r=>r.event==='lsp' && r.syntax && r.generation===ready.generation).length,3);
assert.ok(!rows.some(r=>r.event==='pageerror'));
assert.equal(rows.at(-1).event,'passed');
JS
done
[[ ! -e target/vfs-pair/current ]]
printf '%s\n' "$GITHUB_SHA" > "$work/verified"
date -Is; df -h .; free -h
