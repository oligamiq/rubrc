import {test} from 'node:test';
import assert from 'node:assert/strict';
import {auditFreshStartup} from './audit_fresh_startup.mjs';
import {bindStartupArchive} from './audit_startup_archive_binding.mjs';

function fixture() {
  const fresh = {uri:'file:///src/main.rs', overlay:false};
  const message = "expected u32, found &'static str";
  const result = {status:'complete', errors:[], root:'/candidate', memoryGuard:true, memorySamples:[{}],
    visits:['cold','reload'].map(visit=>({visit,readyMs:25000,endToEndMs:30000,
      state:{phase:'ready',crateGraphReady:true,overlayVisible:false,diagnosticsVersion:1,inlayHintVersion:1},
      interaction:{completionMs:800,diagnosticMs:700,completionCount:1,completionSample:['alloc::'],diagnostics:[message],
        fresh:{before:{...fresh,version:2,publications:1,source:'fn main() { let _ = std:: }',diagnostics:[]},
          after:{...fresh,version:3,publications:2,source:'fn main() { let value: u32 = "type error"; }',diagnostics:[message]}}}}))};
  const identity = {status:'verified',root:result.root,archiveSha256:'e'.repeat(64)};
  const hash = identity.archiveSha256+'  preview.tar.gz';
  return [result,identity,bindStartupArchive(hash,hash,result)];
}
test('keep original and repeat separate, enforce inclusive 30s on both visits',()=>{
  const args=fixture();args[0].visits[1].endToEndMs+=0.001;
  const r=auditFreshStartup(...args);
  assert.equal(r.producer.status,'pass');assert.equal(r.replay.status,'over-budget');assert.equal(r.releaseAcceptance,false);
});
test('reject stale or unrelated publication, wrong archive, overlays and incomplete evidence',()=>{
  for(const edit of [
    (f)=>f.before.diagnostics=f.after.diagnostics,(f)=>f.after.version=f.before.version,
    (f)=>f.after.publications=f.before.publications,(f)=>f.before.version=1,(f)=>f.after.source='stale',
    (f)=>f.before.uri='file:///other.rs',(f)=>f.after.overlay=true,(f)=>delete f.before.overlay,
    (f)=>f.after.diagnostics=['mismatch'],(f)=>delete f.after,
    (_,r)=>r.memoryGuard=false,(_,r)=>r.root='/public',(_,r)=>r.instrumentedProtocolTrace=true,
    (_,r,i)=>i.archiveSha256='a'.repeat(64),(_,r,i,b)=>b.status='unknown',
  ]){
    const args=fixture();edit(args[0].visits[1].interaction.fresh,...args);assert.throws(()=>auditFreshStartup(...args));
  }
});
