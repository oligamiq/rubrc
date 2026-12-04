import { RustDocumentSync } from './rust_document_sync.ts';
import { DocumentActivationGate } from './document_activation_gate.ts';
function assert(v: unknown, message = 'assertion failed'): asserts v { if (!v) throw Error(message); }
function fixture() {
  let text = 'initial', version = 1;
  const doc = { uri: { scheme: 'file', authority: '', path: '/src/main.rs', toString: () => 'file:///src/main.rs' }, languageId: 'rust', get version() { return version; }, getText: () => text };
  return { doc: doc as never, edit(s: string) { text = s; version++; } };
}
const turn = async () => { for (let i = 0; i < 15; i++) await Promise.resolve(); };
Deno.test('deferred open includes edits while waiting and suppresses covered changes', async () => {
  const f=fixture(), gate=new DocumentActivationGate(), writes:string[]=[], sent:string[]=[];
  const sync=new RustDocumentSync(async (_p,s)=>{writes.push(s);},{beforeDidOpen:s=>gate.wait(s)});
  const open=sync.middleware.didOpen!(f.doc,async d=>{sent.push(`open:${d.version}:${d.getText()}`);});
  f.edit('latest'); const change=sync.middleware.didChange!({document:f.doc,contentChanges:[]} as never,async()=>{sent.push('change');});
  await turn(); assert(writes.length===0); gate.open(); await open; await change;
  assert(writes.join() === 'latest'); assert(sent.join() === 'open:2:latest'); sync.dispose();
});
Deno.test('edit during strict mirror retries before open with matching latest version', async()=>{
  const f=fixture(), gate=new DocumentActivationGate(), writes:string[]=[],sent:string[]=[];
  let release!:()=>void; const blocked=new Promise<void>(r=>release=r);
  const sync=new RustDocumentSync(async(_p,s)=>{writes.push(s);if(writes.length===1)await blocked;},{beforeDidOpen:s=>gate.wait(s)});
  const open=sync.middleware.didOpen!(f.doc,async d=>{sent.push(`${d.version}:${d.getText()}`);});gate.open();await turn();
  f.edit('during-write');const change=sync.middleware.didChange!({document:f.doc,contentChanges:[]} as never,async()=>{sent.push('change');});release();await open;await change;
  assert(writes.join() === 'initial,during-write');assert(sent.join() === '2:during-write');sync.dispose();
});
Deno.test('deferred strict write failure rejects and never sends open',async()=>{
  const f=fixture(),gate=new DocumentActivationGate(),error=new Error('write');let sent=false;
  const sync=new RustDocumentSync(async()=>{throw error;},{beforeDidOpen:s=>gate.wait(s),logger:()=>{}});
  const open=Promise.resolve(sync.middleware.didOpen!(f.doc,async()=>{sent=true;})).then(()=>null,e=>e);
  gate.open();assert(await open===error);assert(!sent);sync.dispose();
});
Deno.test('abort rejects pending open and edits without sending either',async()=>{
  const f=fixture(),gate=new DocumentActivationGate();let sent=false;
  const sync=new RustDocumentSync(async()=>{throw Error('unexpected write');},{beforeDidOpen:s=>gate.wait(s)});
  const open=Promise.resolve(sync.middleware.didOpen!(f.doc,async()=>{sent=true;})).catch(e=>e);
  f.edit('edit');const change=Promise.resolve(sync.middleware.didChange!({document:f.doc,contentChanges:[]} as never,async()=>{sent=true;})).catch(e=>e);
  const reason=new Error('disposed');sync.abort(reason);assert(await open===reason);assert(await change===reason);gate.open();assert(!sent);
});
