import { activateRustProject } from './rust_lsp_startup.ts';
function assert(v: unknown): asserts v { if (!v) throw Error('assertion failed'); }
Deno.test('deferred first open follows graph and reset; never cycles language or writes stale snapshot',async()=>{
 const events:string[]=[];let version=1;const model={getValue:()=>`v${version}`,getVersionId:()=>version};
 let release!:()=>void;const graph=new Promise<void>(r=>release=r);
 let open!:()=>void;const opened=new Promise<void>(r=>open=r);
 const pending=activateRustProject({initializedModel:model,model,signal:new AbortController().signal,uri:'file:///src/main.rs',projectSettings:null,
 writeMain:async()=>{throw Error('stale write');},client:{sendNotification:async()=>{throw Error('configuration');}},
 readiness:{waitForCrateGraph:async()=>{await graph;events.push('graph');},noteDocumentChanged:v=>events.push(`reset:${v}`),waitForSemanticReadiness:async()=>{events.push('fresh-semantic');}},
 sync:{waitForDidClose:()=>{throw Error('close');},waitForStrictDidOpen:()=>{events.push('strict');return opened;}},
 releaseInitialDocument:()=>events.push('release'),setModelLanguage:()=>{throw Error('language cycle');},semanticWarming:()=>events.push('warming'),reportProjectProgress:()=>{}});
 version=2;release();for(let i=0;i<10;i++)await Promise.resolve();assert(events.join()==='graph,reset:2,strict,release');
 open();await pending;assert(events.join()==='graph,reset:2,strict,release,warming,fresh-semantic');
});
