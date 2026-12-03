import {test} from 'node:test';
import assert from 'node:assert/strict';
import {measureEditorInteractions} from './startup_interaction_measurement.mjs';

test('retain successful diagnostic witness when markers clear before evaluate', async()=>{
 let text='fn main() {}',version=1,markers=[];
 const oldWindow=globalThis.window,oldDocument=globalThis.document;
 globalThis.window={__rubrcLspTest:{model:{getValue:()=>text,getVersionId:()=>version,getFullModelRange:()=>({}),setValue:v=>{text=v;version++;},uri:'file:///src/main.rs'},editor:{focus(){},setSelection(){},setPosition(){},trigger(){}},monaco:{editor:{getModelMarkers:()=>markers}}}};
 globalThis.document={querySelectorAll:()=>[{textContent:'alloc::'}]};
 const page={
  evaluate:async(fn,...args)=>fn(...args),
  createCDPSession:async()=>({send:async(_,{text:value})=>{text=value;version++;markers=value.includes('type error')?[{message:"expected u32, found &'static str"}]:[];},detach:async()=>{}}),
  waitForSelector:async()=>({boundingBox:async()=>({x:0,y:0})}),
  mouse:{click:async()=>{}},keyboard:{press:async()=>{}},screenshot:async()=>{},
  waitForFunction:async(fn,_options,...args)=>{assert.equal(fn(...args),true);if(globalThis.window.__rubrcDiagnosticWitness)markers=[];},
 };
 try{const r=await measureEditorInteractions(page,'unused');assert.deepEqual(r.diagnostics,["expected u32, found &'static str"]);assert.equal(text,'fn main() {}');}
 finally{globalThis.window=oldWindow;globalThis.document=oldDocument;}
});
