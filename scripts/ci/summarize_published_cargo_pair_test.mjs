import {test} from 'node:test';
import assert from 'node:assert/strict';
import {summarizeVisits} from './summarize_published_cargo_pair.mjs';
const fixture=()=>['published','candidate','candidate','published'].map((arm,i)=>({arm,audit:{status:'prefix-pass',rows:[{kind:'initial',elapsedMs:[100,80,90,110][i]},{kind:'unchanged',elapsedMs:[20,10,12,22][i]}]}}));
test('ABBA descriptive medians never imply release acceptance',()=>{const r=summarizeVisits(fixture());assert.equal(r.rows[0].publishedMedianMs,105);assert.equal(r.rows[0].candidateMedianMs,85);assert.equal(r.rows[0].candidateToPublished,85/105);assert.equal(r.releaseAcceptance,false);assert.equal(r.editCorrectnessIncluded,false);});
test('reject missing visits, altered arm order and invalid observations',()=>{for(const edit of [v=>v.pop(),v=>v.reverse().shift(),v=>v[1].arm='published',v=>v[0].audit.status='failed',v=>v[0].audit.rows[0].elapsedMs=NaN]){const v=fixture();edit(v);assert.throws(()=>summarizeVisits(v));}});
