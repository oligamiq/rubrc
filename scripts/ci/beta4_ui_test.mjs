import test from 'node:test';
import assert from 'node:assert/strict';
import {verifyOutput} from './beta4_ui.mjs';
test('new prompt follows the matching invocation and edited executable',()=>{
 const valid=['/ $ cargo run','Finished profile','Running `target/test`','B4_EDIT','/ $'];
 verifyOutput('beta4','run','edit',valid);
 for(const rows of [valid.slice(1),valid.slice(0,-1),[...valid,'/ $'],valid.map(x=>x.replace('EDIT','COLD')),['/ $ cargo run','/ $']])assert.throws(()=>verifyOutput('beta4','run','edit',rows));
});
test('beta.3 may omit status, B must propagate 101 on E0308, neither runs stale output',()=>{
 const error=['/ $ cargo run','error[E0308]: mismatched types','/ $'];
 verifyOutput('beta3','run','error',error);
 assert.throws(()=>verifyOutput('beta4','run','error',error));
 verifyOutput('beta4','run','error',[...error.slice(0,-1),'Command exited with status: 101','/ $']);
 assert.throws(()=>verifyOutput('beta3','run','error',[...error.slice(0,-1),'B4_EDIT','/ $']));
});
