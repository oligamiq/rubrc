// Public UI regression: don't wait for analyzer readiness before issuing commands.
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import puppeteer from "puppeteer";
import { replaceAndVerifyEditorSource } from "./editor_ui_source.mjs";
import {
  memoryHeadroom,
  monitorBrowserHeadroom,
  requireBrowserHeadroom,
} from "./browser_memory_guard.mjs";
const [url, out] = process.argv.slice(2);
assert.match(url, /^https:\/\/[a-f0-9]{8}\.rubrc\.pages\.dev\/$/);
const result = {
  url,
  started: new Date(),
  errors: [],
  memory: [await memoryHeadroom()],
};
requireBrowserHeadroom(result.memory[0]);
mkdirSync(out);
const token = randomBytes(5).toString("hex"),
  echo = `TERM_${token}`,
  marker = `RUN_${token}`;
const browser = await puppeteer.launch({
  headless: true,
  args: ["--no-sandbox"],
  protocolTimeout: 240000,
});
const stop = monitorBrowserHeadroom(
  browser,
  result.memory,
  (m) => result.errors.push(m),
);
const page = await browser.newPage();
async function sample(name) {
  const state = await page.evaluate(() => {
    const btn = (label) =>
      [...document.querySelectorAll("button")].find((x) =>
        (x.title || x.textContent.trim()) === label
      )?.disabled;
    return {
      ms: performance.now(),
      phase: document.querySelector("[data-rust-analyzer-parallelism]")
        ?.previousElementSibling.innerText.split("\n").at(-1) ?? "ready",
      runDisabled: btn("Compile and Run"),
      targetDisabled: btn("Select target..."),
      newDisabled: btn("New Tab"),
      splitDisabled: btn("Split Pane Horizontally"),
      lines: [...document.querySelectorAll(".xterm-rows>div")].map((x) =>
        x.textContent.replaceAll("\u00a0", " ").trimEnd()
      ).filter(Boolean),
    };
  });
  result[name] = state;
  console.log(
    name,
    state.ms,
    state.phase,
    state.runDisabled,
    state.lines.slice(-3),
  );
  return state;
}
const waitOutput = (marker) =>
  page.waitForFunction(
    (token) => {
      const lines = [...document.querySelectorAll(".xterm-rows>div")].map((x) =>
        x.textContent.replaceAll("\u00a0", " ").trimEnd()
      );
      const i = lines.lastIndexOf(token);
      return i >= 0 && lines.slice(i + 1).some((x) => /^\/ \$/.test(x));
    },
    { timeout: 60000 },
    marker,
  );
try {
  result.browser = await browser.version();
  await page.setViewport({ width: 1280, height: 900 });
  await browser.defaultBrowserContext().overridePermissions(url, [
    "clipboard-read",
    "clipboard-write",
    "clipboard-sanitized-write",
  ]);
  page.on("pageerror", (e) => result.errors.push(String(e)));
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 90000 });
  await page.waitForFunction(
    () =>
      [...document.querySelectorAll(".xterm-rows>div")].some((x) =>
        /^\/ \$/.test(x.textContent.replaceAll("\u00a0", " "))
      ),
    { timeout: 180000 },
  );
  await sample("prompt");
  await page.click(".xterm-helper-textarea");
  await page.keyboard.type(`echo ${echo}`, { delay: 2 });
  await page.keyboard.press("Enter");
  await waitOutput(echo);
  const shell = await sample("shell");
  assert.notEqual(shell.phase, "ready");
  await page.waitForFunction(
    () =>
      /project-activating|semantic-warming/.test(
        document.querySelector("[data-rust-analyzer-parallelism]")
          ?.previousElementSibling.innerText,
      ),
    { timeout: 150000 },
  );
  const active = await sample("project");
  await page.screenshot({ path: out + "/project.png" });
  if (active.runDisabled) {
    await page.click(".xterm-helper-textarea");
    await page.keyboard.type("cargo --version", { delay: 2 });
    await page.keyboard.press("Enter");
    await page.waitForFunction(
      () =>
        [...document.querySelectorAll(".xterm-rows>div")].some((x) =>
          /^cargo \d+\./.test(x.textContent.replaceAll("\u00a0", " ").trim())
        ),
      { timeout: 10000 },
    ).catch(() => {});
    await sample("manualCargo");
  }
  assert.equal(
    active.runDisabled,
    false,
    "Compile and Run blocked by analyzer",
  );
  assert.equal(active.targetDisabled, false);
  assert.equal(active.newDisabled, false);
  assert.equal(active.splitDisabled, false);
  result.source = await replaceAndVerifyEditorSource(
    page,
    `fn main() { println!("${marker}"); }`,
  );
  const run = await page.evaluateHandle(() =>
    [...document.querySelectorAll("button")].find((x) =>
      x.textContent.trim() === "Compile and Run"
    )
  );
  const before = await sample("beforeClick");
  assert.match(before.phase, /project-activating|semantic-warming/);
  assert(!before.lines.includes(marker));
  await run.asElement().click();
  // Either the compiler or analysis can finish first. Verify the shell actually
  // received the command before readiness, not merely that the button worked.
  await page.waitForFunction(
    () =>
      [...document.querySelectorAll(".xterm-rows>div")].some(
        (x) =>
          /^(?:\/ \$ )?cargo run$/.test(
            x.textContent.replaceAll("\u00a0", " ").trim(),
          ),
      ),
    { timeout: 60000 },
  );
  const submitted = await sample("submitted");
  assert.match(submitted.phase, /project-activating|semantic-warming/);
  await page.screenshot({ path: out + "/submitted.png" });
  await waitOutput(marker);
  const finished = await sample("cargo");
  await page.screenshot({ path: out + "/cargo.png" });
  result.outputBeforeReady = finished.phase !== "ready";
  await page.waitForFunction(
    () => !document.querySelector("[data-rust-analyzer-parallelism]"),
    { timeout: 180000 },
  );
  const ready = await sample("ready");
  assert.equal(ready.runDisabled, false);
  await replaceAndVerifyEditorSource(
    page,
    'fn main() { let n: u32 = "not a number"; }',
  );
  await page.waitForSelector(".monaco-editor .squiggly-error", {
    visible: true,
    timeout: 60000,
  });
  await page.keyboard.press("F8");
  await page.waitForFunction(
    () =>
      /expected\s+`?u32`?,?\s+found\s+`?&('static )?str/i.test(
        document.body.innerText.replaceAll("\u00a0", " "),
      ),
    { timeout: 20000 },
  );
  await page.screenshot({ path: out + "/diagnostic.png" });
  result.diagnostic = true;
  assert.deepEqual(result.errors, []);
  result.status = "pass";
} catch (error) {
  result.error = String(error);
  await sample("failure").catch(() => {});
  await page.screenshot({ path: out + "/failure.png" }).catch(() => {});
  throw error;
} finally {
  await stop();
  await browser.close();
  result.finished = new Date();
  writeFileSync(out + "/result.json", JSON.stringify(result, null, 2) + "\n");
}
