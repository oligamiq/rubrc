import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {lifecycleMode} from './wvl_experiment.mjs';
test('build the cache-capable pinned analyzer before building B, not the old bundled CLI',()=>{
 const script=readFileSync(new URL('beta4_build.sh',import.meta.url),'utf8');
 assert.match(script,/cd \.\.\/rust-analyzer[\s\S]*cargo build --locked -Zbuild-std=std,panic_unwind -p rust-analyzer[\s\S]*wasm-opt -O3 "\$raw" -o "\$RUBRC_LSP_WASM"[\s\S]*bash scripts\/build_vfs_pair.sh[\s\S]*cmp "\$RUBRC_LSP_WASM" "\$stage\/crates\/vfs\/lsp_opt.wasm"/);
});
const source=readFileSync(new URL('../../.github/workflows/stdlib-cache-ci.yml',import.meta.url),'utf8');
test('beta.4 targets the protected manual comparison branch only, never release CI',()=>{
 const env={GITHUB_ACTIONS:'true',RUBRC_LIFECYCLE:'b',RUBRC_PAIR_SELECT:'0',RUBRC_NATIVE_EXIT:'1',RUBRC_HOSTED_MULTI:'1',GITHUB_REPOSITORY:'oligamiq/rubrc',GITHUB_REF:'refs/heads/perf/guest-lifecycle-multi-20261219',GITHUB_EVENT_NAME:'workflow_dispatch'};
 assert.equal(lifecycleMode(env),'b');
 for(const patch of [{GITHUB_REF:'refs/heads/main'},{GITHUB_EVENT_NAME:'push'},{GITHUB_REPOSITORY:'example/rubrc'}])assert.throws(()=>lifecycleMode({...env,...patch}));
 for(const id of ['beta4-build','beta4-measure']){
  const block=source.split(`\n  ${id}:\n`)[1]?.split(/\n  [a-z]/)[0];assert.ok(block,id);
  for(const token of ["github.event_name == 'workflow_dispatch'",`github.ref == '${env.GITHUB_REF}'`,"github.repository == 'oligamiq/rubrc'","inputs.mode == 'beta4-comparison'",'contents: read','test "$(git rev-parse HEAD)" = "$GITHUB_SHA"','if: always()'])assert.ok(block.includes(token),token);
  assert.doesNotMatch(block,/write|deploy|wrangler|guest_lifecycle_multi.sh/);
 }
 assert.match(source,/inputs.mode != 'beta4-comparison'/);
 assert.match(source,/needs: beta4-build[\s\S]*fail-fast: false[\s\S]*layout: \[single, multi\]/);
});
