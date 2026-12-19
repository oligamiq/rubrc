#!/usr/bin/env bash
# Private, raw-core Chrome fixture only. Do not modify the selected pair or publish this tree.
set -euo pipefail
root=$(pwd -P)
single=$(realpath "${1:?single output}")
multi=$(realpath "${2:?multi output}")
assets=$(realpath "${3:?directory containing std-cache.json and rust-src.sqfs}")
for core in "$single" "$multi"; do test -s "$core/vfs.core.wasm"; done
frontend=$(mktemp -d "${RUBRC_UI_SCRATCH:-$root/target/vfs-pair}/lifecycle-ui.XXXXXXXX")
copy=(cp -l)
if [[ $(stat -c %d "$frontend") != "$(stat -c %d "$root")" ]]; then copy=(cp); fi
git archive HEAD page lib scripts | tar -C "$frontend" -xf -
for directory in . page page/src/worker_process/vfs_bindings; do
  ln -s "$root/$directory/node_modules" "$frontend/$directory/node_modules"
done
mkdir -p "$frontend/target/vfs-pair/pair"
ln -s "$single" "$frontend/target/vfs-pair/pair/single"
ln -s "$multi" "$frontend/target/vfs-pair/pair/multi"
printf '%s\n' "$frontend/target/vfs-pair/pair" > "$frontend/target/vfs-pair/current"
"${copy[@]}" "$assets"/std-* "$assets/rust-src.sqfs" "$root/page/public/shell-guest.wasm" "$frontend/page/public/"
(
  cd "$frontend/page"
  sed -i '/const generation = beginLspTestGeneration(/i\  Object.assign(window, {__guestRuntime:runtime});' src/lsp_test_api.ts
  # Let an external timer observe existing command/child RPC boundaries without
  # adding any Wasm callbacks, logging, or counters to the measured cores.
  sed -i '/const farm = new WASIFarm(/i\      Object.assign(window, {__guestCallbacks:hostCallbacks});' src/production_runtime.ts
  sed -i '/if (import.meta.env.PROD) {/s/import.meta.env.PROD/false/' src/worker_process/util_cmd.ts
  if [[ ${#copy[@]} == 2 ]]; then
    sed -i 's/{ copyFile, mkdir/{ link, copyFile, mkdir/;s/await copyFile(source, destination)/await link(source, destination)/' ../scripts/finalize_vfs_asset.mjs
  fi
  VITE_RUBRC_MEASUREMENT_TRACE=0 VITE_RUBRC_LSP_TEST=1 RUBRC_VFS_PAIR=1 VITE_RUBRC_SHELL_KILL=1 node ../node_modules/vite/bin/vite.js build --outDir dist
)
"${copy[@]}" "$root/.rubrc-cache/sysroot/rust_wasm/v0.2.1/wasm32-wasip1.tar.br" "$frontend/page/dist/local-target.vfsbr"
if [[ -f $single/../lifecycle-inputs.txt ]]; then
  [[ $(dirname "$single") == "$(dirname "$multi")" && $single == */single && $multi == */multi ]]
  (
    cd "$(dirname "$single")"
    sha256sum -c guests.sha256
    for mode in single multi; do
      cp lifecycle-inputs.txt "$frontend/page/dist/$mode.inputs"
      {
        sha256sum guests.sha256
        printf 'frontend=%s\nmeasurementTrace=0\n' "$(git -C "$root" rev-parse HEAD)"
        sha256sum "$root/scripts/fixtures/guest_lifecycle/frontend.sh"
        printf 'core=%s\n' "$(sha256sum "$mode/vfs.core.wasm" | cut -d' ' -f1)"
      } >> "$frontend/page/dist/$mode.inputs"
    done
  )
fi
printf '%s\n' "$frontend/page/dist"
