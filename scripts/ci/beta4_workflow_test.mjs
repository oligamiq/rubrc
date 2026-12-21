import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {lifecycleMode} from './wvl_experiment.mjs';
test('build the cache-capable pinned analyzer before building B, not the old bundled CLI',()=>{
 const script=readFileSync(new URL('beta4_build.sh',import.meta.url),'utf8');
 assert.match(script,/cd \.\.\/rust-analyzer[\s\S]*cargo build --locked -Zbuild-std=std,panic_unwind -p rust-analyzer[\s\S]*wasm-opt -O3 "\$raw" -o "\$RUBRC_LSP_WASM"[\s\S]*bash scripts\/build_vfs_pair.sh[\s\S]*cmp "\$RUBRC_LSP_WASM" "\$stage\/crates\/vfs\/lsp_opt.wasm"/);
});
const source=readFileSync(new URL('../../.github/workflows/stdlib-cache-ci.yml',import.meta.url),'utf8');
test('formal bundles reject diagnostic main and worker JavaScript even under hashed names',async()=>{
 const {assertProductionJS}=await import('./beta4_inputs.mjs');
 assert.equal(typeof assertProductionJS,'function');
 assert.doesNotThrow(()=>assertProductionJS('assets/main-123.js',Buffer.from('globalThis.onmessage=()=>{}')));
 for(const marker of ['__b4ChildTrace','__b4ChildAck']){
   assert.throws(()=>assertProductionJS('assets/worker-45.js',Buffer.from(`a.${marker}=true`)),/diagnostic/);
 }
});
test('production preflight uses the same B build without dispatching formal timings',()=>{
 const job=id=>source.split(`\n  ${id}:\n`)[1].split(/\n  [a-z]/)[0];
 assert.ok(job('beta4-build').includes("inputs.mode == 'beta4-preflight'"));
 assert.ok(!job('beta4-measure').includes('beta4-preflight'));
 assert.ok(source.includes("inputs.mode != 'beta4-preflight'"));
 const build=readFileSync(new URL('beta4_build.sh',import.meta.url),'utf8');
 assert.ok(build.includes('--test guest_bounds --test guest_drain --test native_exit'));
 assert.ok(build.includes('wasm-tools validate --features all "$stage/$mode/vfs.core.wasm"'));
});
test('multi-only replay is manual, bound to original production inputs and never resumes a prefix',()=>{
 const block=source.split('\n  beta4-multi-replay:\n')[1]?.split(/\n  [a-z]/)[0];assert.ok(block,'missing replay job');
 for(const token of ["github.event_name == 'workflow_dispatch'","github.ref == 'refs/heads/perf/guest-lifecycle-multi-20261219'","github.repository == 'oligamiq/rubrc'","inputs.mode == 'beta4-multi-replay'",'contents: read','actions: read','test "$(git rev-parse HEAD)" = "$GITHUB_SHA"','if: always()','run-id: 50510716315','artifact-ids: 17320050205','44adc808541d8810ccda0aec160556a8a5f8d74d9599976ff03be243445a168a','afc859a4653c9082939cd94e01d8656d26e19d02','beta4_ui.mjs inputs.json multi ci-logs/formal','sha256sum -c -'])assert.ok(block.includes(token),token);
 assert.doesNotMatch(block,/write|deploy|wrangler|RUBRC_LIFECYCLE|beta4_build|GITHUB_SHA=/);
 assert.ok(source.includes("inputs.mode != 'beta4-multi-replay'"));
});
test('single diagnostic never narrows the formal comparison',()=>{
 const job=id=>source.split(`\n  ${id}:\n`)[1].split(/\n  [a-z]/)[0];
 assert.ok(job('checks').includes("inputs.mode != 'beta4-single'"));
 assert.match(source,/options: \[validation, [^\n]*\bbeta4-single\b/);
 const measure=job('beta4-measure');
 for(const block of [job('beta4-build'),measure]){
  const gate=block.split('runs-on:')[0];
  assert.match(gate,/github.event_name == 'workflow_dispatch' &&\s+github.ref == 'refs\/heads\/perf\/guest-lifecycle-multi-20261219' && \(inputs.mode == 'beta4-comparison' \|\| inputs.mode == 'beta4-single'/);
  assert.doesNotMatch(block,/run-id:|artifact-ids:|write|deploy|wrangler/);
 }
 assert.match(measure,/command: \[check, build, run, metadata\]/);
 assert.match(measure,/needs: beta4-build[\s\S]*name: beta4-pair-\$\{\{ github.run_id \}\}-\$\{\{ github.run_attempt \}\}/);
 const rule=measure.match(/exclude:\s+- layout: \$\{\{ inputs.mode == '([^']+)' && '([^']+)' \|\| '([^']+)' \}\}/);
 assert.ok(rule);
 const layouts=measure.match(/layout: \[([^\]]+)\]/)[1].split(', ');
 const enabled=mode=>layouts.filter(layout=>layout!==(mode===rule[1]?rule[2]:rule[3]));
 assert.deepEqual(enabled('beta4-single'),['single']);
 assert.deepEqual(enabled('beta4-comparison'),['single','multi']);
});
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
