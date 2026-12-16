// Run against a paired site built with VITE_RUBRC_LSP_TEST=1. No production test flags.
import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import puppeteer from "puppeteer";
import {
  closeBrowserStaticServer,
  startBrowserStaticServer,
} from "../lsp_browser_static_server.mjs";
import {
  memoryHeadroom,
  monitorBrowserHeadroom,
  requireBrowserHeadroom,
} from "./browser_memory_guard.mjs";

const [root, output, ...cases] = process.argv.slice(2);
const results = {
  started: new Date(),
  root,
  memory: [await memoryHeadroom()],
  runs: [],
};
requireBrowserHeadroom(results.memory[0]);
const sysroot = await readFile(
  ".rubrc-cache/sysroot/rust_wasm/v0.2.1/wasm32-wasip1.tar.br",
);
const server = await startBrowserStaticServer({
  rootDirectory: resolve(root),
  port: 0,
});
const browser = await puppeteer.launch({
  headless: true,
  args: ["--no-sandbox", "--disable-features=BackForwardCache"],
  protocolTimeout: 180000,
});
const stop = monitorBrowserHeadroom(
  browser,
  results.memory,
  (e) => console.error(e),
);
results.browser = await browser.version();
let run;
server.on("request", (req) => {
  if (req.url.includes("vfs.core-")) {
    run.requests.push(req.url);
    console.log(req.url);
  }
});
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 960 });
page.on(
  "requestfailed",
  (req) => console.error("request failed", req.url(), req.failure()),
);
page.on("workercreated", (w) => console.log("worker", w.url().slice(-40)));
page.on("pageerror", (error) => {
  run.errors.push(String(error));
  console.error(error);
});
page.on("console", (msg) => {
  const text = msg.text();
  if (
    /completion|Wasm memory:|Retrying with|startup failed|panicked|caught error|unreachable|Error:|\[memory-imports\]|rust-analyzer|fatal|failed/i
      .test(text)
  ) {
    console.log(msg.type(), text.slice(0, 600));
    if (text.includes("Wasm memory:")) run.modes.push(text);
    if (text.startsWith("[memory-imports]")) {
      run.imports.push(Number(text.split(" ")[1]));
    }
  }
});
// Keep large binary responses on ordinary HTTP streams, not the CDP control pipe.
await page.evaluateOnNewDocument(() => {
  const original = window.fetch;
  window.fetch = (input, options) =>
    original(
      String(input).endsWith("/wasm32-wasip1.tar.br")
        ? "/local-sysroot"
        : input,
      options,
    );
});
const [serve] = server.listeners("request");
server.removeListener("request", serve);
server.on("request", async (req, res) => {
  if (req.url === "/local-sysroot") {
    res.writeHead(200, {
      "Content-Type": "application/octet-stream",
      "Content-Length": sysroot.length,
    });
    return res.end(sysroot);
  }
  if (/^\/assets\/util_cmd-[\w-]+\.js$/.test(req.url)) {
    const prefix = `
      const originalInstantiate = WebAssembly.instantiate;
      WebAssembly.instantiate = async function(module, imports) {
        if(module instanceof WebAssembly.Module && imports?.env?.memory) {
          const n = WebAssembly.Module.imports(module).filter(i=>i.kind==='memory').length;
          console.info('[memory-imports] ' + n);
          if (${
      run.name === "link"
    } && n>1) throw new WebAssembly.LinkError('injected multi link error');
        }
        return originalInstantiate(module, imports);
      };
      if (${
      run.name.startsWith("unsupported")
    }) WebAssembly.Module = new Proxy(WebAssembly.Module, {
        construct(target,args) {
          if (args[0].byteLength < 100 && args[0][19]===5) throw new WebAssembly.CompileError('simulated unsupported');
          return Reflect.construct(target,args);
        }
      });
      if (${run.name === "missing"}) {
        const fetchAsset = globalThis.fetch;
        globalThis.fetch = (url, opts) => String(url).includes('vfs.core-multi-') ? Promise.resolve(new Response('',{status:404})) : fetchAsset(url,opts);
      }
    `;
    res.writeHead(200, {
      "Content-Type": "text/javascript",
      "Cross-Origin-Embedder-Policy": "require-corp",
      "Cross-Origin-Opener-Policy": "same-origin",
    });
    return res.end(
      prefix + await readFile(resolve(root, req.url.slice(1)), "utf8"),
    );
  }
  serve(req, res);
});
const wait = (fn, ...args) =>
  page.waitForFunction(fn, { timeout: 120000 }, ...args);
const rows = () => page.evaluate(() => window.rows());
async function command(text, expected) {
  await page.click(".xterm-helper-textarea");
  await page.keyboard.type(text);
  const start = Date.now();
  await page.keyboard.press("Enter");
  await wait(
    (s) =>
      window.rows().some((row) => row.includes(s)) &&
      window.rows().at(-1) === "/ $",
    expected,
  );
  const ms = Date.now() - start;
  run.commands.push({ text, expected, ms, rows: (await rows()).slice(-14) });
  console.log(text, expected, ms);
}
async function edit(text, errors) {
  const before = await page.evaluate((text) => {
    const api = window.__rubrcLspTest;
    const previous = api.mainDiagnosticsPublicationCount;
    api.model.setValue(text + "\n");
    return previous;
  }, text);
  console.log("edit", text, before);
  // An edit between two error-free files need not republish diagnostics.
  await wait(
    (text, errors) => {
      const api = window.__rubrcLspTest;
      return api.vfsWrites.some((write) =>
        write.path === "/src/main.rs" && write.content === text + "\n"
      ) &&
        (errors === null ||
          errors ===
            api.monaco.editor.getModelMarkers({ resource: api.model.uri }).some(
              (m) => m.severity === api.monaco.MarkerSeverity.Error,
            ));
    },
    text,
    errors,
  );
}
try {
  for (const name of cases) {
    await page.goto("about:blank");
    run = {
      name,
      requests: [],
      modes: [],
      imports: [],
      errors: [],
      commands: [],
    };
    results.runs.push(run);
    const single = [
      "single",
      "unsupported",
      "unsupported-auto",
      "link",
      "missing",
    ].includes(name);
    const query = ["auto", "unsupported-auto"].includes(name)
      ? ""
      : `&memory=${name === "single" ? "single" : "multi"}`;
    const url =
      `http://127.0.0.1:${server.address().port}/?other=1${query}#kept`;
    console.log("start", name, url);
    await page.goto(url, { waitUntil: "domcontentloaded" });
    await page.evaluate(() => {
      window.rows = () =>
        [...document.querySelectorAll(".xterm-rows>div")].map((e) =>
          e.textContent.replaceAll("\u00a0", " ").trimEnd()
        ).filter(Boolean);
    });
    const trace = setInterval(
      () =>
        page.evaluate(
          () => [
            window.__rubrcLspTest?.startup?.phase,
            window.rows().slice(-4),
          ],
        ).then(console.log).catch(() => {}),
      15000,
    );
    try {
      await wait(() =>
        window.__rubrcLspTest?.ready && window.rows().at(-1) === "/ $"
      );
    } finally {
      clearInterval(trace);
    }
    run.readyMs = await page.evaluate(() => performance.now());
    run.rows = await rows();
    console.log("ready", run.readyMs, run.requests, run.imports);
    assert.equal(page.url(), url);
    assert.equal(run.imports.at(-1), single ? 1 : 6);
    assert.equal(run.modes.length, ["link", "missing"].includes(name) ? 2 : 1);
    assert(
      run.modes.at(-1).includes(single ? "memory: single" : "memory: multi"),
    );
    assert.equal(
      run.modes.at(-1).includes("warning:"),
      ["unsupported", "link", "missing"].includes(name),
    );
    if (!["link", "missing"].includes(name)) {
      assert(
        run.requests.every((url) =>
          url.includes(single ? "core-single-" : "core-multi-")
        ),
      );
    }
    assert(run.requests.length > 0);
    if (name === "warm") {
      assert(!run.requests.some((url) => url.includes(".part-")));
    }
    await command("echo MEM_OK", "MEM_OK");
    if (["single", "multi"].includes(name)) {
      await edit("fn main() { let _ = std::env::curr; }", null);
      // didChange may still be queued after VFS sync, and unchanged diagnostics
      // are not republished. Wait on the actual LSP response instead.
      await page.waitForFunction(async () => {
        const result = await window.__rubrcLspTest.requestCompletion(
          "file:///src/main.rs",
          { line: 0, character: "fn main() { let _ = std::env::curr".length },
        );
        const labels = (Array.isArray(result) ? result : result?.items ?? [])
          .map((i) => i.label);
        if (
          !window.lastCompletion ||
          window.lastCompletion.length !== labels.length
        ) console.info("[completion]", JSON.stringify(labels.slice(0, 20)));
        window.lastCompletion = labels;
        return labels.includes("current_dir") ||
          labels.includes("current_dir()");
      }, { polling: 500, timeout: 30000 });
      run.completion = "current_dir";
      await edit('fn main() { println!("FIRST_OK"); }', false);
      await command("cargo r", "FIRST_OK");
      await edit('fn main() { println!("EDIT_OK"); }', false);
      await command("cargo r", "EDIT_OK");
      await edit('fn main() { let _: u32 = "oops"; }', true);
      await command("cargo r", "E0308");
      await edit('fn main() { println!("RECOVER_OK"); }', false);
      await command("cargo r", "RECOVER_OK");
    }
    assert.deepEqual(run.errors, []);
    run.passed = true;
    await writeFile(output, JSON.stringify(results, null, 2));
  }
} catch (error) {
  console.error(error);
  run.failure = String(error);
  run.editor = await page.evaluate(() => {
    const api = window.__rubrcLspTest;
    return {
      completion: window.lastCompletion,
      startup: api?.startup,
      model: api?.model?.getValue(),
      events: api?.lspEvents?.slice(-6),
    };
  }).catch(() => null);
  run.lastRows = await rows().catch(() => []);
  console.error(run.lastRows);
  process.exitCode = 1;
} finally {
  await stop();
  await browser.close();
  await closeBrowserStaticServer(server);
  await writeFile(output, JSON.stringify(results, null, 2));
}
