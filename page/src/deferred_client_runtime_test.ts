import { expect, mock, test } from 'bun:test';
import type { RuntimeLspDependencies } from './app_runtime.ts';
mock.module('monaco-languageclient',()=>({MonacoLanguageClient:class{}}));
mock.module('vscode',()=>({Uri:{file:(v:string)=>v}}));
mock.module('vscode-languageclient/browser.js',()=>({ProgressType:class{},vsdiag:{DocumentDiagnosticReportKind:{full:'full'}}}));
for (const cancel of [false,true]) test(`deferred client graph/edit lifecycle cancel=${cancel}`,async()=>{
 const {startRustLspClient}=await import('./rust_lsp_client.ts');
 const controller=new AbortController();const events:string[]=[];let text='initial',version=1;
 let receive!:(p:{data:unknown})=>void;let changed!:()=>void;let open:Promise<unknown>=Promise.resolve();
 let releaseGraph!:(s:string)=>void;const graph=new Promise<string>(r=>releaseGraph=r);
 const model={getValue:()=>text,getVersionId:()=>version,onDidChangeContent:(cb:()=>void)=>{changed=cb;return{dispose(){}};},getFullModelRange:()=>({startLineNumber:1,startColumn:1,endLineNumber:1,endColumn:10})};
 const doc={uri:{scheme:'file',authority:'',path:'/src/main.rs',toString:()=> 'file:///src/main.rs'},languageId:'rust',get version(){return version;},getText:()=>text};
 const runtime={ctx:{input_string_id:'input',ls_id:'ls'} as never,signal:controller.signal,adopter:{adoptOperationOwner(){}},factories:{
  createSharedObject:(value:unknown)=>{receive=value as typeof receive;return{bc:{close(){}}};},
  createSharedObjectRef:()=>({proxy:<T>()=>(async()=>{events.push('write');}) as T,bc:{close(){}}})
 }} satisfies RuntimeLspDependencies;
 const session=await startRustLspClient(runtime,{editor:{setModelLanguage:()=>{throw Error('unexpected reopen');}}} as never,model as never,{
  createClient(options){return{
   start:async()=>{options.messageTransports.reader.listen(()=>{});open=Promise.resolve(options.clientOptions.middleware!.didOpen!(doc as never,async d=>{
    events.push(`open:${d.version}:${d.getText()}`);
    const body=JSON.stringify({jsonrpc:'2.0',method:'textDocument/publishDiagnostics',params:{uri:'file:///src/main.rs',version:d.version,diagnostics:[]}});
    receive({data:new TextEncoder().encode(`Content-Length: ${new TextEncoder().encode(body).length}\r\n\r\n${body}`)});
   })).catch(e=>e);},
   needsStop:()=>true,stop:async()=>{},onProgress:()=>({dispose(){}}),sendNotification:async()=>{},
   sendRequest:async(method:string)=>{events.push(method);if(method==='rust-analyzer/viewCrateGraph')return await graph;if(method==='textDocument/inlayHint')return [];throw Error(method);}
  } as never;}
 },{singleProjectInitialization:true,deferInitialDocument:true});
 expect(events).toEqual(['write']); // start returned although first document remains gated
 const activation=session.activateProject(model,controller.signal,()=>events.push('warming'),()=>{});
 text='latest';version=2;changed();
 if(cancel){const reason=new Error('cancel activation');controller.abort(reason);await expect(activation).rejects.toBe(reason);expect(await open).toBe(reason);expect(events.some(e=>e.startsWith('open:'))).toBe(false);}
 else{releaseGraph('digraph g {\n_0 [label="rubrc_main"];\n_1 [label="core"];\n_2 [label="alloc"];\n_3 [label="std"];\n}');await activation;await open;expect(events.filter(e=>e.startsWith('open:'))).toEqual(['open:2:latest']);expect(events.indexOf('rust-analyzer/viewCrateGraph')).toBeLessThan(events.indexOf('open:2:latest'));expect(events).toContain('textDocument/inlayHint');}
 await session.dispose();
});
