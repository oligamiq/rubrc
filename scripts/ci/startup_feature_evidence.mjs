import assert from 'node:assert/strict';

// Inspect compiler invocations, not merely workflow environment declarations.
export function auditStartupFeatures(invocations) {
  const required = {vfs: ['mutable-file-clock','rustc-worker-entry-reset','waiter-aware-memory-lock'],vfs_shell: ['sysroot-read-coalescing']};
  const results=[];
  for(const [crate,features] of Object.entries(required)) {
    const type=crate==='vfs'?'cdylib':'bin';
    const rows=invocations.filter(row=>row.tool==='rustc'&&row.args[row.args.indexOf('--crate-name')+1]===crate&&row.args[row.args.indexOf('--crate-type')+1]===type&&row.args[row.args.indexOf('--target')+1]==='wasm32-wasip1-threads');
    assert.ok(rows.length,`missing actual ${crate} compilation`);
    for(const row of rows) {
      assert.equal(row.status,0);assert.ok(!row.signal&&!row.error);
      const cfg=row.args.filter((arg,i)=>row.args[i-1]==='--cfg');
      for(const feature of features)assert.ok(cfg.includes(`feature="${feature}"`),`missing ${crate} feature ${feature}`);
      assert.ok(!cfg.includes('feature="debug-log"'),'strong startup build must not enable shell debug-log');
      assert.ok(!cfg.includes('feature="workspace-write-mtime"'),'legacy clock cannot substitute mutable-file-clock');
      results.push({crate,type,features:cfg.filter(s=>s.startsWith('feature='))});
    }
  }
  return {status:'verified-compiler-features',compilations:results,scope:'actual VFS and shell compile features; not frontend flags, final artifact, or runtime acceptance'};
}
