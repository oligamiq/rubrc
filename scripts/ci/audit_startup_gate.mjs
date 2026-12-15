import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
// Audit the existing diagnostic capture conservatively: endToEndMs also includes
// screenshots/restoration. Passing this bound implies interactions finished by it.
export function auditStartupGate(result, limitMs=30000){
 assert.ok(!result.instrumentedSysrootBridge&&!result.console?.some(v=>v.text?.startsWith('[sysroot-bridge] ')),'instrumented bridge captures cannot satisfy startup timing acceptance');
 assert.ok(!result.instrumentedProtocolTrace&&!result.visits?.some(v=>v.protocolTrace),'instrumented protocol captures cannot satisfy startup timing acceptance');
 assert.equal(result.status,'complete');assert.ok(!result.error);assert.deepEqual(result.errors,[]);
 assert.deepEqual(result.visits.map(v=>v.visit),['cold','reload']);
 const visits=result.visits.map(v=>{
  assert.equal(v.state.phase,'ready');assert.equal(v.state.crateGraphReady,true);
   assert.equal(v.state.overlayVisible,false,'startup overlay must be absent');
  assert.ok(v.state.diagnosticsVersion!==undefined&&v.state.diagnosticsVersion===v.state.inlayHintVersion);
  for(const key of ['readyMs','endToEndMs'])assert.ok(Number.isFinite(v[key])&&v[key]>0);
  assert.ok(v.endToEndMs>=v.readyMs);
  const interaction=v.interaction;assert.ok(interaction&&interaction.completionCount>0);
  assert.ok(interaction.completionSample.some(s=>/^(alloc|any|arch|array|collections|env|time)::/.test(s)),'actual standard library completion required');
  assert.ok(interaction.diagnostics.some(s=>/expected u32.*(?:str|&.*str)|mismatch/i.test(s)),'actual error diagnostic required');
  for(const key of ['completionMs','diagnosticMs'])assert.ok(Number.isFinite(interaction[key])&&interaction[key]>=0);
  assert.ok(v.endToEndMs>=v.readyMs+interaction.completionMs+interaction.diagnosticMs,'interaction clocks inconsistent');
  return {visit:v.visit,readyMs:v.readyMs,completionMs:interaction.completionMs,diagnosticMs:interaction.diagnosticMs,endToEndMs:v.endToEndMs,withinLimit:v.endToEndMs<=limitMs};
 });
 return {status:visits.every(v=>v.withinLimit)?'pass':'over-budget',limitMs,scope:'actual completion+diagnostic cold/reload bound; NOT published Cargo or complete release acceptance',releaseAcceptance:false,visits};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){const result=auditStartupGate(JSON.parse(await readFile(process.argv[2],'utf8')));await writeFile(process.argv[3],JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result,null,2));if(result.status!=='pass')process.exitCode=2;}
