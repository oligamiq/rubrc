// Mechanism-only reproduction with the actual installed SharedObject package.
// Does not establish when or why the browser LSP decoder first fails.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {stripTypeScriptTypes} from 'node:module';
const source=await readFile(new URL('../../node_modules/@oligami/shared-object/lib/base.ts',import.meta.url),'utf8');
const {SharedObject}=await import('data:text/javascript;base64,'+Buffer.from(stripTypeScriptTypes(source)).toString('base64'));
const Native=globalThis.BroadcastChannel;
const calls=[];
class Channel {
 constructor(name){this.name=name;this.closed=false;}
 close(){calls.push('close');this.closed=true;}
 postMessage(value){calls.push(value.msg);if(this.closed)throw new DOMException('Channel is closed','InvalidStateError');}
}
globalThis.BroadcastChannel=Channel;
try {
 let object;
 object=new SharedObject(()=>{calls.push('decoder-failure-handler');object.bc.close();},'bounded-fixture');
 assert.throws(()=>object.bc.onmessage({data:{msg:'func_call::call',from:'child',to:'parent',names:['.self'],args:[],id:'call1'}}),{name:'InvalidStateError'});
 assert.deepEqual(calls,['decoder-failure-handler','close','func_call::return','func_call::error']);
 console.log(JSON.stringify({status:'reproduced',calls,scope:'Closing channel synchronously inside callback makes SharedObject reply then error-reply throw; not proof of original stream-corruption cause'},null,2));
} finally {globalThis.BroadcastChannel=Native;}
