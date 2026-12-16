import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {auditConditions,checkConditions} from './audit_cargo_conditions.mjs';

const root=new URL('../../docs/results/release-gates-20261203/index-cargo-47271816806/',import.meta.url);
const load=name=>JSON.parse(readFileSync(new URL(name,root),'utf8'));
const proof={pair:load('cargo-abba/result.json'),manifest:load('../public-snapshot.json'),
  identity:load('candidate-identity.json'),published:load('public-identity.json'),binding:load('candidate-startup-binding.json'),
  captures:['cargo-abba/1-published','cargo-abba/2-candidate','cargo-abba/3-candidate','cargo-abba/4-published','candidate-four-run'].map(p=>load(p+'/result.json'))};

test('reproduce serial ABBA and four-run audit from recorded raw witnesses',async()=>{
  const report=await auditConditions(fileURLToPath(root));
  assert.equal(report.publishedResources,83);
  assert.deepEqual(report.sequence.map(r=>r.compiling),[true,false,true,false]);
  assert.equal(report.uniqueWorkloads,5);
  assert.equal(report.releaseAcceptance,false);
});
test('reject wrong root, overlap, spoofed workload, missing barriers, or mixed artifacts',()=>{
  for(const edit of [
    p=>p.captures[1].root=p.captures[0].root,
    p=>p.captures[2].startedAt=p.captures[1].startedAt,
    p=>p.captures[2].token=p.captures[1].token,
    p=>p.captures[4].runs[2].workload=p.captures[4].runs[0].workload,
    p=>p.captures[3].targetAfter='',p=>p.captures[0].runs[1].baseline='',
    p=>p.captures[1].runs[0].preparationQuietMs=0,p=>p.captures[3].browser='other',
    p=>p.captures[4].runs[1].kind='edited',p=>p.pair.visits[1].code=1,
    p=>p.published.resources.pop(),p=>p.binding.archiveSha256='f'.repeat(64),
  ]){
    const copy=structuredClone(proof);edit(copy);assert.throws(()=>checkConditions(copy));
  }
});
