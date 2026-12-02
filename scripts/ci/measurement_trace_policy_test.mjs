import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {enableMeasurementTrace} from '../../page/src/measurement_trace_policy.ts';
test('trace defaults remain unchanged and timing opt-out leaves test API independent',()=>{
 for(const api of [undefined,'0','1'])for(const trace of [undefined,'0','1'])assert.equal(enableMeasurementTrace(api,trace),api==='1'&&trace!=='0');
});
test('both high-volume trace call sites use shared explicit policy',async()=>{
 for(const name of ['util_cmd.ts','vfs_bindings/inst.ts']){
  const s=await readFile(new URL('../../page/src/worker_process/'+name,import.meta.url),'utf8');
  assert.match(s,/const debugTraceEnabled = enableMeasurementTrace\(/);
  assert.match(s,/VITE_RUBRC_MEASUREMENT_TRACE/);
 }
});
