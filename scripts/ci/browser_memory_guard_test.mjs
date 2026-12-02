import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseMemoryHeadroom,requireBrowserHeadroom} from './browser_memory_guard.mjs';
const fixture='MemTotal:       16000000 kB\nMemAvailable:    7000000 kB\nSwapTotal:        8000000 kB\nSwapFree:              0 kB\n';
test('parse required fields and accept sufficient RAM even with full swap',()=>{
 const m=parseMemoryHeadroom(fixture);assert.equal(m.SwapFree,0);requireBrowserHeadroom(m);
});
test('reject missing or inconsistent memory counters',()=>{
 for(const s of [fixture.replace('MemAvailable','Other'),fixture.replace('7000000','17000000'),fixture.replace('SwapFree:              0','SwapFree:        9000000')])assert.throws(()=>parseMemoryHeadroom(s));
});
test('refuse low headroom before launching Chrome',()=>{
 assert.throws(()=>requireBrowserHeadroom(parseMemoryHeadroom(fixture.replace('7000000','4000000'))),/refusing/);
});
