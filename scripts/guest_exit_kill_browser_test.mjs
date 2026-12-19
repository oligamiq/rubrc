// Local-only measurement fixture. See guest-exit-kill-20261217/REPORT.md for
// the isolated Vite instrumentation. No runtime handle in the public bundle.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import puppeteer from "puppeteer";
import {
  closeBrowserStaticServer,
  startBrowserStaticServer,
} from "./lsp_browser_static_server.mjs";
const [dist, mode = "multi", variant = "isolated"] = process.argv.slice(2);
assert(
  dist && ["single", "multi"].includes(mode) &&
    ["baseline", "eh", "isolated"].includes(variant),
  "usage: node scripts/guest_exit_kill_browser_test.mjs DIST MODE VARIANT",
);
const log = (event, data = {}) =>
  console.log(JSON.stringify({ event, mode, variant, ...data }));
// Serve an unmodified, pinned Brotli sysroot on localhost without CDP request interception.
const server = await startBrowserStaticServer({
  rootDirectory: resolve(dist),
  port: 0,
});
let browser, page, monitor, peakWorkers = 0, created = 0, peakRssKiB = 0;
try {
  browser = await puppeteer.launch({
    headless: true,
    args: [
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--disable-dev-shm-usage",
      "--disk-cache-size=1048576",
    ],
    protocolTimeout: 180000,
  });
  page = await browser.newPage();
  const cdp = await browser.target().createCDPSession();
  let sampling = false;
  monitor = setInterval(async () => {
    if (sampling) return;
    sampling = true;
    try {
      const { processInfo } = await cdp.send("SystemInfo.getProcessInfo");
      const samples = await Promise.all(
        processInfo.filter((p) => p.type === "renderer").map(async (p) => {
          const text = await readFile(`/proc/${p.id}/status`, "utf8").catch(
            () => "",
          );
          return Number(text.match(/VmRSS:\s*(\d+)/)?.[1] ?? 0);
        }),
      );
      peakRssKiB = Math.max(peakRssKiB, samples.reduce((a, b) => a + b, 0));
    } catch {
    } finally {
      sampling = false;
    }
  }, 250);
  page.on("workercreated", () => {
    created++;
    peakWorkers = Math.max(peakWorkers, page.workers().length);
  });
  page.on(
    "pageerror",
    (e) =>
      log("pageerror", { message: e.message, stack: e.stack?.slice(0, 900) }),
  );
  page.on("console", (m) => {
    if (
      m.type() === "error" ||
      /Wasm memory:|stdlib-cache|startup-sysroot|startup-memory|panic|trap|Failed|unreachable/i
        .test(m.text())
    ) log("console", { text: m.text().slice(0, 800) });
  });
  await page.evaluateOnNewDocument(() => {
    const fetch = window.fetch.bind(window);
    window.fetch = (url, init) =>
      String(url).endsWith("/v0.2.1/wasm32-wasip1.tar.br")
        ? fetch("/local-target.vfsbr", init)
        : fetch(url, init);
  });
  log("start", { version: await browser.version() });
  await page.goto(`http://127.0.0.1:${server.address().port}/?memory=${mode}`, {
    waitUntil: "domcontentloaded",
  });
  const probe = setInterval(() =>
    void page.evaluate(() => ({
      phase: window.__rubrcLspTest?.startup?.phase,
      ready: window.__rubrcLspTest?.ready,
      state: window.__guestRuntime?.state.phase,
      tail: window.__guestRuntime?.terminal.out(0).slice(-180),
    })).then((x) => log("progress", x)).catch(() => {}), 10000);
  try {
    await page.waitForFunction(
      () =>
        window.__rubrcLspTest?.ready &&
        window.__guestRuntime?.state.phase === "ready",
      { timeout: 120000 },
    );
  } finally {
    clearInterval(probe);
  }
  const start = await page.evaluate(() => {
    const r = window.__guestRuntime;
    const text = r.terminal.out(0);
    const out = window.__guestOut = {};
    const orig = r.terminal.write.bind(r.terminal);
    r.terminal.write = (id, data, error) => {
      const o = out[id];
      if (o) {
        const s = new TextDecoder().decode(data);
        o.text = (o.text + s).slice(-32768);
        if (s.includes("PULSE")) o.last = performance.now();
        if (s.includes("PEER")) o.peerWrites = (o.peerWrites ?? 0) + 1;
        if (o.text.endsWith(" $ ")) {
          o.prompts++;
          o.end = performance.now();
        }
      }
      return orig(id, data, error);
    };
    out[0] = { text: "", prompts: 0 };
    for (const id of [42]) {
      out[id] = { text: "", prompts: 0 };
      r.attachTerminal(id, {
        write() {},
        size: () => ({ cols: 80, rows: 24 }),
      });
    }
    return {
      generation: r.generation,
      memory: text.match(/Wasm memory: [^\r\n]+/g)?.at(-1),
      startupMs: performance.now(),
    };
  });
  log("ready", start);
  assert(
    start.memory?.includes(`${mode} (${mode === "single" ? 1 : 6} shared)`),
    "fallback or unknown layout",
  );
  await page.waitForFunction(() => window.__guestOut[42].prompts, {
    timeout: 8000,
  });
  async function send(id, line) {
    await page.evaluate(({ id, line }) => {
      window.__guestOut[id] = {
        text: "",
        prompts: 0,
        start: performance.now(),
      };
      return window.__guestRuntime.inputTerminal(id, line + "\r");
    }, { id, line });
  }
  async function finish(id, label, pattern, timeout = 120000) {
    await page.waitForFunction((id) => window.__guestOut[id].prompts, {
      timeout,
      polling: 12,
    }, id);
    const o = await page.evaluate((id) => window.__guestOut[id], id);
    log(label, {
      ms: o.end - o.start,
      prompts: o.prompts,
      tail: o.text.slice(-320),
      workers: page.workers().length,
      created,
      peakWorkers,
      peakRssKiB,
      ...(o.cancel
        ? { promptMs: o.end - o.cancel, lastPulseMs: o.last - o.cancel }
        : {}),
    });
    assert.equal(o.prompts, 1);
    assert.doesNotMatch(
      o.text,
      /panicked at|RuntimeError:|memory access out of bounds/,
    );
    assert.match(o.text, pattern);
    if (label === "invalid") {
      assert.doesNotMatch(o.text, /RUBRC_FIRST|Running `target/);
      if (variant !== "baseline") {
        assert.match(o.text, /Command exited with status: 101/);
      }
    }
    if (label === "early-close") assert.doesNotMatch(o.text, /closed channel/);
    if (label === "pipe") assert.match(o.text, /10000\s+10000\s+48894/);
    if (label === "reuse") assert.doesNotMatch(o.text, /PULSE|Interrupt/);
  }
  async function cmd(line, pattern, label = line, id = 0) {
    await send(id, line);
    await finish(id, label, pattern);
  }
  async function edit(text) {
    const index = await page.evaluate((text) => {
      const a = window.__rubrcLspTest;
      const i = a.vfsWrites.length;
      a.model.setValue(text);
      return i;
    }, text);
    await page.waitForFunction(
      (text, i) =>
        window.__rubrcLspTest.vfsWrites.slice(i).some((w) =>
          w.path === "/src/main.rs" && w.content === text
        ),
      { timeout: 20000 },
      text,
      index,
    );
  }
  async function interrupt(line, label) {
    await send(0, line);
    await page.waitForFunction(
      () => /PULSE\r?\nPULSE/.test(window.__guestOut[0].text),
      { timeout: 90000 },
    );
    await page.evaluate(() => {
      const o = window.__guestOut[0];
      o.cancel = performance.now();
      return window.__guestRuntime.interruptTerminal(0);
    });
    try {
      await finish(0, label, / \$ $/, 6000);
    } catch (error) {
      if (error.name === "TimeoutError") {
        log("no-prompt", {
          label,
          limitMs: 6000,
          ...await page.evaluate(() => {
            const o = window.__guestOut[0];
            return { prompts: o.prompts, lastPulseMs: o.last - o.cancel };
          }),
        });
      }
      throw error;
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
    assert.equal(await page.evaluate(() => window.__guestOut[0].prompts), 1);
    await cmd("echo recovered", /\nrecovered\r?\n/, "reuse");
    await cmd("echo unaffected", /\nunaffected\r?\n/, "second-session", 42);
    const result = await page.evaluate(async () => ({
      generation: window.__guestRuntime.generation,
      syntax: !!await window.__rubrcLspTest.requestSyntaxTree(
        "file:///src/main.rs",
      ),
    }));
    assert.equal(result.generation, start.generation);
    assert(result.syntax);
    log("lsp", result);
  }
  for (let i = 0; i < 4; i++) await cmd("echo warm", /\nwarm\r?\n/, "echo");
  await cmd("echo needle > sample", / \$ $/);
  await cmd("cat sample | grep needle", /\nneedle\r?\n/);
  await cmd("seq 1 10000 | wc", /\n[^\n]*10000[^\n]*\n/, "pipe");
  await cmd("yes ok | head -n 1", /\nok\r?\n/, "early-close");
  await edit('fn main(){println!("RUBRC_FIRST");}\n');
  await cmd("cargo run", /RUBRC_FIRST/, "cold");
  await cmd("cargo run", /RUBRC_FIRST/, "unchanged");
  await edit('fn main(){let _: i32 = "bad";}\n');
  await cmd("cargo run", /E0308/, "invalid");
  await edit('fn main(){println!("RUBRC_FIXED");}\n');
  await cmd("cargo run", /RUBRC_FIXED/, "edited");
  await interrupt("yes PULSE | cat", "interrupt-pipe");
  await edit('fn main(){loop {println!("PULSE");}}\n');
  await interrupt("cargo run", "interrupt-guest");
  if (variant === "isolated") {
    await edit(
      'fn main(){println!("PULSE");println!("PULSE");loop {std::hint::spin_loop();}}\n',
    );
    await interrupt("cargo run", "interrupt-spin");
    await edit('fn main(){println!("AFTER_KILL");}\n');
    await cmd("cargo run", /AFTER_KILL/, "rebuild-after-kill");
    await cmd("cargo --version | cat", /\ncargo \d+\./, "mixed-pipe");
    await edit(
      'fn main(){println!("NATURAL_EXIT");std::process::exit(130);}\n',
    );
    await cmd(
      "cargo run",
      /NATURAL_EXIT[\s\S]*Command exited with status: 130/,
      "natural-exit",
    );
    // Verify routing in a non-default terminal while another invocation is
    // still producing output. A later echo by itself cannot prove survival.
    await send(0, "yes PEER | cat");
    await page.waitForFunction(() => window.__guestOut[0].peerWrites >= 3, {
      timeout: 10000,
    });
    await edit(
      'fn main(){println!("PULSE");println!("PULSE");loop {std::hint::spin_loop();}}\n',
    );
    await send(42, "cargo run");
    await page.waitForFunction(
      () => /PULSE\r?\nPULSE/.test(window.__guestOut[42].text),
      { timeout: 30000 },
    );
    const stop = (id) =>
      page.evaluate((id) => {
        window.__guestOut[id].cancel = performance.now();
        return window.__guestRuntime.interruptTerminal(id);
      }, id);
    await stop(42);
    await finish(42, "interrupt-nondefault", / \$ $/, 6000);
    const after = await page.evaluate(() => window.__guestOut[0].peerWrites);
    await page.waitForFunction(
      (n) => window.__guestOut[0].peerWrites >= n + 3,
      { timeout: 6000 },
      after,
    );
    assert.equal(await page.evaluate(() => window.__guestOut[0].prompts), 0);
    await stop(0);
    await finish(0, "interrupt-peer", / \$ $/, 6000);
    assert.equal(await page.evaluate(() => window.__guestOut[42].prompts), 1);
    await cmd("echo recovered", /\nrecovered\r?\n/, "reuse", 42);
    await cmd("echo recovered", /\nrecovered\r?\n/, "reuse", 0);
    if (process.env.RUBRC_TEST_FULL_PIPE === "1") {
      // Test build observes BuiltinBridge.exchange at the parent RPC boundary.
      // sleep keeps its stdin alive without reading. Its lifetime must not be
      // shortened by killing the producer, nor gate the producer's close RPC.
      await page.evaluate(() => {
        window.__pipeProbe = { drained: 0, closed: 0 };
      });
      await send(0, "yes FILL | sleep 12");
      await page.waitForFunction(() => window.__pipeProbe.drained >= 1024, {
        timeout: 11000,
      });
      await new Promise((resolve) => setTimeout(resolve, 100));
      const before = await page.evaluate(() => window.__pipeProbe);
      assert.equal(before.drained, 1024);
      assert.equal(before.closed, 0);
      await stop(0);
      await page.waitForFunction(() => window.__pipeProbe.closed, {
        timeout: 2000,
      });
      const probe = await page.evaluate(() => ({
        ...window.__pipeProbe,
        prompts: window.__guestOut[0].prompts,
        releaseMs: window.__pipeProbe.closed - window.__guestOut[0].cancel,
      }));
      log("full-pipe-release", probe);
      assert.equal(probe.drained, 1024);
      assert.equal(probe.prompts, 0);
      assert(probe.releaseMs >= 0 && probe.releaseMs < 2000);
      await finish(0, "resident-return", /Interrupted/, 15000);
      assert(
        await page.evaluate(() =>
          window.__guestOut[0].end - window.__guestOut[0].start >= 11900
        ),
      );
      await cmd("echo recovered", /\nrecovered\r?\n/, "reuse");
    }
  }
  log("passed", { peakWorkers, created, peakRssKiB });
} catch (error) {
  if (page) {
    log(
      "failure",
      await page.evaluate(() => ({
        startup: window.__rubrcLspTest?.startup?.phase,
        runtime: window.__rubrcLspTest?.runtime,
        body: document.body.innerText.slice(-450),
        terminal: window.__guestOut?.[0]?.text.slice(-700),
        main: window.__guestRuntime?.terminal.out(0).slice(-500),
      })).catch(() => ({})),
    );
  }
  throw error;
} finally {
  clearInterval(monitor);
  await browser?.close();
  await closeBrowserStaticServer(server);
}
