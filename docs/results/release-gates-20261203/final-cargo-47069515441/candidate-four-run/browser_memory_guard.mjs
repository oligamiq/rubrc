import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

export function parseMemoryHeadroom(text) {
  const values = {};
  for (const key of ['MemTotal', 'MemAvailable', 'SwapTotal', 'SwapFree']) {
    const match = text.match(new RegExp(`^${key}:\\s+(\\d+) kB$`, 'm'));
    assert.ok(match, `missing ${key}`);
    values[key] = Number(match[1]);
    assert.ok(Number.isSafeInteger(values[key]) && values[key] >= 0);
  }
  assert.ok(values.MemTotal > 0 && values.MemAvailable <= values.MemTotal);
  assert.ok(values.SwapFree <= values.SwapTotal);
  return values;
}

export async function memoryHeadroom() {
  if (process.platform !== 'linux') throw Error('memory-guarded diagnostic requires Linux /proc/meminfo');
  return {epochMs: Date.now(), ...parseMemoryHeadroom(await readFile('/proc/meminfo', 'utf8'))};
}

export function requireBrowserHeadroom(sample, minimumKiB = 6 * 1024 * 1024) {
  assert.ok(Number.isSafeInteger(minimumKiB) && minimumKiB > 0);
  if (sample.MemAvailable < minimumKiB) throw Error(`browser preflight: MemAvailable ${sample.MemAvailable} KiB below ${minimumKiB} KiB; refusing memory-pressure run`);
}

// This guard closes only the browser launched by this measurement. It neither
// kills unrelated processes nor changes host swap. Samples are diagnostic data.
export function monitorBrowserHeadroom(browser, samples, onFailure) {
  let busy = false, stopped = false;
  let pending = Promise.resolve();
  const timer = setInterval(() => {
    if (busy || stopped) return;
    busy = true;
    pending = (async () => {
      try {
        const sample = await memoryHeadroom();
        if (samples.length < 1000) samples.push(sample);
        if (sample.MemAvailable < 1024 * 1024) {
          stopped = true;
          clearInterval(timer);
          onFailure('browser memory guard: host MemAvailable below 1 GiB');
          await browser.close();
        }
      } catch (error) { onFailure(`memory monitor: ${error}`); }
      finally { busy = false; }
    })();
  }, 2000);
  return async () => { stopped = true; clearInterval(timer); await pending; };
}
