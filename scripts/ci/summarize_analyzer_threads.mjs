// Summarize isolated thread-count probes without turning phase shifts into wins.
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {auditStartupGate} from './audit_startup_gate.mjs';
const [output,...inputs]=process.argv.slice(2);
assert.ok(inputs.length>=2);
const arms=[];
for(const input of inputs){
 const root=resolve(input),capture=JSON.parse(await readFile(join(root,'result.json'),'utf8'));
 const audit=auditStartupGate(capture);
 const visits=capture.visits.map(v=>{
  const time=phase=>{const entries=v.phases.filter(p=>p.phase===phase);assert.equal(entries.length,1,`expected exactly one ${phase}`);return entries[0].ms;};
  const activation=time('project-activating'),semantic=time('semantic-warming'),ready=time('ready');
  assert.ok(ready>=semantic&&semantic>=activation);
  return {visit:v.visit,readyMs:v.readyMs,endToEndMs:v.endToEndMs,activationMs:semantic-activation,semanticMs:ready-semantic,activationAndSemanticMs:ready-activation};
 });
 arms.push({root,browser:capture.browser,startedAt:capture.startedAt,finishedAt:capture.finishedAt,startupAudit:audit.status,visits});
}
assert.equal(new Set(arms.map(a=>a.browser)).size,1,'browser versions differ');
for(let i=1;i<arms.length;i++)assert.ok(Date.parse(arms[i].startedAt)>=Date.parse(arms[i-1].finishedAt),'runs overlap or are not chronologically ordered');
const result={scope:'sequential exploratory thread probes, no confidence interval or release acceptance',releaseAcceptance:false,arms,limitations:['Unbalanced order; one cold/reload browser per arm.','Bundled diagnostic alterations are not a source-built production artifact.','Earlier phase timings can absorb semantic work; total actual interaction time remains the gate.','Local results cannot be directly compared with hosted runner durations.']};
await writeFile(output,JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(arms.map(a=>({root:a.root,audit:a.startupAudit,visits:a.visits})),null,2));
