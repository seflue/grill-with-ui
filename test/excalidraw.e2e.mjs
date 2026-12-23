// The Use Excalidraw checkbox against a real server, and excalidraw-visual.html drawing a scene
// in the page's sandboxed iframe. The template part needs network (it loads Excalidraw from esm.sh).
// PLAYWRIGHT_PKG=/path/to/@playwright/test/index.mjs node test/excalidraw.e2e.mjs
import assert from "node:assert/strict";
import { spawn, execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = await import(process.env.PLAYWRIGHT_PKG || "@playwright/test");
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const server = join(root, "server.mjs");
const scratch = mkdtempSync(join(tmpdir(), "grill-excalidraw-"));
const env = { ...process.env, GRILL_HOME: join(scratch, "home") };
const evidence = process.env.GRILL_EVIDENCE_DIR;
if (evidence) mkdirSync(evidence, { recursive: true });
const cli = (args, input) => execFileSync(process.execPath, [server, ...args], { env, cwd: scratch, encoding: "utf8", input });
const { session } = JSON.parse(cli(["new", "--topic", "Excalidraw choice"]));
const patch = (value) => cli(["patch", "--session", session], JSON.stringify(value));
patch({ agent: { status: "waiting", handled: 0 }, questions: [{ id: "q1", round: 1, title: "Draw it?", rec: { text: "Yes", why: "To see it." } }] });

const child = spawn(process.execPath, [server, "serve", "--session", session], { env, stdio: ["ignore", "pipe", "inherit"] });
let browser;
try {
  const url = await new Promise((resolve, reject) => {
    let output = "";
    const timeout = setTimeout(() => reject(new Error("Server did not become ready")), 5000);
    child.stdout.on("data", (chunk) => {
      output += chunk;
      const line = output.split("\n").find((s) => s.includes('"type":"ready"'));
      if (line) { clearTimeout(timeout); resolve(JSON.parse(line).url); }
    });
  });
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const box = page.locator("#use-excalidraw");
  const enabled = (on) => page.waitForFunction((v) => document.querySelector("#use-excalidraw").disabled === !v, on);
  const send = async (selector) => {
    const response = page.waitForResponse((r) => r.url().endsWith("/send"));
    await page.locator(selector).click();
    assert.equal((await response).status(), 200);
    return JSON.parse(readFileSync(join(session, "events.jsonl"), "utf8").trim().split("\n").at(-1));
  };

  await page.goto(url);
  await box.waitFor();
  assert.equal(await box.isDisabled(), true, "not checkable without Excalidraw");
  assert.equal(await box.isChecked(), false);

  patch({ excalidraw: true });
  await enabled(true);
  assert.equal(await box.isChecked(), true, "on by default once available");
  if (evidence) await page.screenshot({ path: join(evidence, "excalidraw-available.png") });
  await box.uncheck();
  await page.reload();
  await enabled(true);
  assert.equal(await box.isChecked(), false, "the choice survives a reload");
  const off = await send("#visualize");
  assert.deepEqual(off.actions, [{ type: "visualize", subagent: true, excalidraw: false }]);

  // Draw a scene from the shipped template and show it through /visual.
  const shape = { type: "rectangle", x: 100, y: 350, width: 320, height: 140 };
  const scene = {
    library: [{ name: "Store", meaning: "keeps data", elements: [{ ...shape, id: "l1", label: { text: "Store", fontSize: 36 } }] }],
    diagrams: [{ elements: [
      { type: "cameraUpdate", width: 1600, height: 1200, x: 0, y: -150 },
      { ...shape, id: "a", label: { text: "Page", fontSize: 36 } },
      { ...shape, id: "b", x: 800, label: { text: "Agent", fontSize: 36 } },
      { type: "arrow", id: "ab", x: 420, y: 420, width: 380, height: 0, points: [[0, 0], [380, 0]], endArrowhead: "arrow", label: { text: "sends", fontSize: 30 } },
    ] }],
  };
  const template = readFileSync(join(root, "excalidraw-visual.html"), "utf8");
  const filled = template.replace('{ "library": [], "diagrams": [] }', () => JSON.stringify(scene));
  assert.notEqual(filled, template, "the template has its empty scene");
  writeFileSync(join(session, "visual.html"), filled);
  patch({ agent: { handled: off.seq }, visual: { kind: "diagram", version: 1, note: "v1" } });
  const frame = page.frameLocator("#visual-frame");
  const slide = frame.locator(".slide svg");
  await slide.waitFor({ timeout: 60000 });
  assert.equal(await slide.getAttribute("viewBox"), "0 0 1600 900", "a diagram fills exactly one 16:9 slide");
  assert.deepEqual((await slide.locator("text").allTextContents()).sort(), ["Agent", "Page", "sends"]);
  await frame.locator("#library .blocks svg").waitFor({ state: "attached" });
  assert.equal(await frame.locator("figcaption").textContent(), "Store: keeps data");
  if (evidence) await page.screenshot({ path: join(evidence, "excalidraw-visual.png") });

  await box.check();
  const on = await send("#regen");
  assert.deepEqual(on.actions, [{ type: "visualize", subagent: true, excalidraw: true }]);

  patch({ excalidraw: false, agent: { handled: on.seq } });
  await enabled(false);
  assert.equal(await box.isChecked(), false, "unchecked while the tool is away");
  console.log("excalidraw e2e: passed (availability, default, reload, send payload, template rendered in the sandbox)");
} finally {
  if (browser) await browser.close();
  child.kill();
  rmSync(scratch, { recursive: true, force: true });
}
