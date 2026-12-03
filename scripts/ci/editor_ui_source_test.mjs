import {test} from 'node:test';
import assert from 'node:assert/strict';
import {replaceAndVerifyEditorSource} from './editor_ui_source.mjs';
function fake(actual){const calls=[];return {calls,keyboard:{async down(k){calls.push(['down',k]);},async up(k){calls.push(['up',k]);},async press(k){calls.push(['press',k]);}},async focus(s){calls.push(['focus',s]);},async evaluate(fn,arg){const text=String(fn);if(text.includes('querySelector'))return '.monaco-editor .native-edit-context';if(text.includes('readText'))return actual;calls.push(['evaluate',arg]);},async waitForFunction(){calls.push(['wait']);}};}
test('public source roundtrip uses paste copy and rejects altered text',async()=>{
 const source='fn main() {\n println!("x");\n}\n',p=fake(source);
 assert.equal((await replaceAndVerifyEditorSource(p,source)).source,source);
 assert.equal(p.calls.filter(c=>c[0]==='focus').length,5);
 for(let i=0;i<p.calls.length;i++)if(p.calls[i][0]==='down')assert.deepEqual(p.calls.slice(i-2,i),[['focus','.monaco-editor .native-edit-context'],['wait']]);
 assert.deepEqual(p.calls.filter(c=>c[0]==='press').map(c=>c[1]),['KeyA','KeyV','KeyA','KeyC','ArrowRight']);
 await assert.rejects(()=>replaceAndVerifyEditorSource(fake(source+'}'),source),e=>e.actualSource===source+'}');
 assert.equal((await replaceAndVerifyEditorSource(fake(source.replaceAll('\n','\r\n')),source)).method,'public clipboard paste/copy roundtrip');
});
