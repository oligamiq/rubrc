import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mapHost} from './guest_symbols.mjs';

const names=Array.from({length:301},(_,i)=>`  (func $f${i} (;${i+11};) (type 4) ...)`).join('\n');
const exports=Array.from({length:300},(_,i)=>`  (export "a${i}" (func $f${i}))`).join('\n');
const merged=Array.from({length:300},(_,i)=>`  (export "a${i}" (func ${i+3}))`).join('\n');

test('translate internal host frames using only an unambiguous export displacement',()=>{
  const raw=names+'\n'+exports;
  const good=mapHost(merged,[names,raw]);
  assert.equal(good.offset,-8);
  assert.equal(good.anchors,300);
  assert.equal(good.functions[303],'$f300');
  assert.equal(good.functions[304],undefined);
  assert.throws(()=>mapHost(merged,[raw,raw]),/unique/);
  assert.throws(()=>mapHost(merged.replace('(func 77)','(func 78)'),[raw]),/unique/);
  assert.throws(()=>mapHost(merged.split('\n')[0],[raw]),/unique/);
});
