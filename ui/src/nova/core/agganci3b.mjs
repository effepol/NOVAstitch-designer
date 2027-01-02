// Module 0 — the Font Creator's interface 3B on the real window (Chromium, Playwright): the mode bar
// between the title bar and the context bar, the strips fixed above and below the canvas (the canvas gets
// smaller, never covered, the strips still while zooming), Ctrl S to the module; without modules, and once
// removed, the window measures as before.
//
// Use (from the repository's root; first: npm run wasm):
//   node ui/src/nova/core/agganci3b.mjs

import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(here, "../../../..");
const UI = path.join(REPO, "ui");
const { chromium } = createRequire(path.join(REPO, "package.json"))("playwright");

let failed = 0;
const check = (ok, msg) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${msg}`);
  if (!ok) failed++;
};

const { createServer } = await import(pathToFileURL(path.join(UI, "node_modules/vite/dist/node/index.js")).href);
// NOVAstitch (module m, B2): strictPort false, another port when one is taken (checks running at the same time)
const server = await createServer({ root: UI, configFile: path.join(UI, "vite.config.ts"), server: { port: 0, strictPort: false, hmr: false }, logLevel: "error", clearScreen: false });
await server.listen();
const browser = await chromium.launch();
try {
  const page = await (await browser.newContext({ locale: "it-IT", viewport: { width: 1366, height: 768 } })).newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForSelector(".menu-btn", { timeout: 60000 });
  await page.waitForTimeout(1500);

  /** The rectangles of the window's parts. */
  const measure = () =>
    page.evaluate(() => {
      const r = (sel) => {
        const e = document.querySelector(sel);
        if (!e) return null;
        const b = e.getBoundingClientRect();
        return { top: Math.round(b.top), bottom: Math.round(b.bottom), left: Math.round(b.left), right: Math.round(b.right), height: Math.round(b.height) };
      };
      return { menubar: r(".menubar"), titlebar: r(".titlebar"), contextbar: r(".contextbar"), modebar: r(".nova-mode-bar"), canvas: r(".canvas-wrap"), top: r(".nova-canvas-strip-top"), bottom: r(".nova-canvas-strip-bottom"), bottombar: r(".bottombar") };
    });
  /** Runs `fn(m)` in the page with the registry in `m`. */
  const run = (fn) => page.evaluate(async (src) => new Function("m", `return (${src})(m)`)(await import("/src/nova/core/registry.ts")), fn.toString());
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  const before = await measure();
  check(before.canvas && before.canvas.height > 300 && !before.modebar && !before.top && !before.bottom, `without modules: no mode bar, no strips (canvas ${before.canvas?.height} px high)`);

  await run((m) => {
    window.__off = [
      m.showModeBar({ id: "prova.bar", module: "prova", render: () => "Font di prova" }),
      m.showCanvasStrip({ id: "prova.alto", module: "prova", side: "top", height: 60, render: () => "A B C" }),
      m.showCanvasStrip({ id: "prova.basso", module: "prova", side: "bottom", height: 48, render: () => "prova" }),
    ];
  });
  await page.waitForTimeout(400);
  const on = await measure();
  const barH = on.modebar?.height ?? 0;
  check(!!on.modebar && on.modebar.top === before.titlebar.bottom && on.contextbar.top === on.modebar.bottom && barH > 0, `the mode bar between the title bar and the context bar (${barH} px)`);
  check(on.modebar && on.modebar.left === on.titlebar.left && on.modebar.right === on.titlebar.right, `the mode bar is full width, as the title bar (${on.modebar?.left}–${on.modebar?.right}, title bar ${on.titlebar.left}–${on.titlebar.right})`);
  check(on.top?.height === 60 && on.bottom?.height === 48, "the strips: 60 px above, 48 px below");
  check(on.top && on.canvas && on.top.bottom <= on.canvas.top && on.canvas.bottom <= on.bottom.top, "the strips do not cover the canvas: above it and below it");
  check(on.canvas && before.canvas.height - on.canvas.height === barH + 60 + 48, `the canvas is smaller by the bar and the strips (${before.canvas.height} → ${on.canvas?.height} px)`);
  check(on.bottombar.bottom === before.bottombar.bottom && on.bottom.bottom <= on.bottombar.top, "the bottom bar stays at the bottom, under the strip");

  // zoom and scroll: the strips stay still
  const cx = on.canvas.left + 200;
  const cy = on.canvas.top + 150;
  await page.mouse.move(cx, cy);
  await page.keyboard.down("Control");
  await page.mouse.wheel(0, -400);
  await page.keyboard.up("Control");
  await page.mouse.wheel(0, 300);
  await page.waitForTimeout(300);
  const moved = await measure();
  check(same(moved.top, on.top) && same(moved.bottom, on.bottom) && same(moved.canvas, on.canvas), "zooming and scrolling: the strips and the canvas stay where they are");

  // Ctrl S to the module
  await run((m) => {
    window.__saved = [];
    window.__off.push(m.takeSaveKey({ id: "prova.save", module: "prova", save: (saveAs) => window.__saved.push(saveAs) }));
  });
  await page.mouse.click(cx, cy);
  await page.keyboard.press("Control+s");
  await page.keyboard.press("Control+Shift+s");
  await page.waitForTimeout(200);
  const saved = await page.evaluate(() => window.__saved);
  check(same(saved, [false, true]), `Ctrl S and Ctrl Shift S go to the module (${JSON.stringify(saved)})`);

  await page.evaluate(() => window.__off.forEach((off) => off()));
  await page.waitForTimeout(400);
  const after = await measure();
  check(same(after, before), "removed: the window measures as before");
  check(errors.length === 0, `no errors in the page${errors.length ? ": " + errors.join("; ") : ""}`);
} finally {
  await browser.close();
  await server.close();
}
if (failed) {
  console.log(`${failed} check(s) failed`);
  process.exit(1);
}
