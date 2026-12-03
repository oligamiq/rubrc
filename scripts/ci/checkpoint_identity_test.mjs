import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {validateCheckpointIdentity} from './optimizer_checkpoint.mjs';
const identity=()=>({schemaVersion:1,inputSha256:'a'.repeat(64),programSha256:'b'.repeat(64),args:['-O3','$INPUT','--output','$OUTPUT'],sourceSha:'c'.repeat(40),mode:'batching-on',profile:'strong-compatible-v1',binaryenCores:'1',stage:'wvl'});
const key=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
test('bind stopped input identity to exact key and invocation',()=>{const i=identity();assert.equal(validateCheckpointIdentity(i,key(i),{args:['-O3','/tmp/in','--output','out'],stage:'wvl',sourceSha:i.sourceSha}),i);});
test('reject tampered stop input, arguments and context',()=>{const i=identity(),k=key(i);for(const change of [x=>x.inputSha256='d'.repeat(64),x=>x.args[0]='-O4',x=>x.stage='core']){const x=identity();change(x);assert.throws(()=>validateCheckpointIdentity(x,k));}assert.throws(()=>validateCheckpointIdentity(i,k,{sourceSha:'bad'}));assert.throws(()=>validateCheckpointIdentity(i,k,{args:['-O4','in','--output','out']}));});
