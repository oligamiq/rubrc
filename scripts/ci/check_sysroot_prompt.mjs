// Check the visible input line before sending any key (Enter itself redraws it).
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import puppeteer from 'puppeteer';
import { startBrowserStaticServer, closeBrowserStaticServer } from '../lsp_browser_static_server.mjs';
import { memoryHeadroom, monitorBrowserHeadroom, requireBrowserHeadroom } from './browser_memory_guard.mjs';

const [root, out] = process.argv.slice(2);
await mkdir(out);
const result = { root, started: new Date(), memory: [await memoryHeadroom()], errors: [] };
requireBrowserHeadroom(result.memory[0]);
const server = await startBrowserStaticServer({ rootDirectory: resolve(root), port: 0 });
const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
const stop = monitorBrowserHeadroom(browser, result.memory, message => result.errors.push(message));
try {
  result.browser = await browser.version();
  const page = await browser.newPage();
  page.on('pageerror', e => result.errors.push(String(e)));
  // Keep all demo commands in xterm's visible rows, including the initial help.
  await page.setViewport({ width: 1280, height: 2800 });
  await page.goto(`http://127.0.0.1:${server.address().port}/`, { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => {
    window.rows = () => [...document.querySelectorAll('.xterm-rows>div')]
      .map(x => x.textContent.replaceAll('\u00a0', ' ').trimEnd()).filter(Boolean);
  });
  const loaded = "Sysroot 'wasm32-wasip1' loaded successfully";
  await page.waitForFunction(s => window.rows().some(row => row.includes(s)), { timeout: 120000 }, loaded);
  result.loadedMs = await page.evaluate(() => performance.now());
  await page.waitForFunction(() => window.rows().at(-1) === '/ $', { timeout: 3000 })
    .catch(e => { if (e.name !== 'TimeoutError') throw e; });
  result.promptMs = await page.evaluate(() => performance.now());
  result.before = await page.evaluate(() => window.rows());
  await page.screenshot({ path: `${out}/prompt.png` });
  const index = result.before.findLastIndex(row => row.includes(loaded));
  assert(index >= 0);
  assert.deepEqual(result.before.slice(index + 1), ['/ $']);
  assert(!result.before.some(row => /\$ Loading (Rust source|sysroot)/.test(row)));
  assert.deepEqual(result.before.filter(row => row.startsWith('/ $ ')), [
    '/ $ help',
    '/ $ echo Hello, World!',
    '/ $ ls -la',
    '/ $ tree',
    '/ $ seq | grep 2 | head -n5',
  ]);
  assert.equal(result.before[result.before.indexOf('/ $ echo Hello, World!') + 1], 'Hello, World!');
  await page.click('.xterm-helper-textarea');
  await page.keyboard.type('echo PROMPT_OK');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.rows().includes('PROMPT_OK') && window.rows().at(-1) === '/ $', { timeout: 10000 });
  result.after = await page.evaluate(() => window.rows());
  assert.deepEqual(result.after.slice(-3), ['/ $ echo PROMPT_OK', 'PROMPT_OK', '/ $']);
  assert.deepEqual(result.errors, []);
  result.status = 'pass';
} finally {
  await stop();
  await browser.close();
  await closeBrowserStaticServer(server);
  await writeFile(`${out}/result.json`, JSON.stringify(result, null, 2));
  console.log(result.before?.slice(-8), result.after?.slice(-3));
}
