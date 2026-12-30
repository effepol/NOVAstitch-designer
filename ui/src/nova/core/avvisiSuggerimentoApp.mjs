// The toasts above the tool's label at the bottom of the canvas (Architect): in the real app (Chromium), with the
// label shown the lowest toast ends 8 px above it; with no label the column is back at its place (48 px from the
// bottom). Every toast, m's «N linee di direzione grigie non contano…» too. Italian and British English.
// node ui/src/nova/core/avvisiSuggerimentoApp.mjs [folder for the screenshots]

import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(here, "../../../..");
const UI = path.join(REPO, "ui");
const OUT = process.argv[2] ? path.resolve(process.argv[2]) : null;
const { chromium } = createRequire(path.join(REPO, "package.json"))("playwright");

let failed = 0;
const check = (ok, msg) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${msg}`);
  if (!ok) failed++;
};

const TEXT = { it: "3 linee di direzione grigie non contano: escono dal pezzo", en: "3 grey direction lines do not count: they leave the piece" };

const { createServer } = await import(pathToFileURL(path.join(UI, "node_modules/vite/dist/node/index.js")).href);
const server = await createServer({ root: UI, configFile: path.join(UI, "vite.config.ts"), server: { port: 0, strictPort: false, hmr: false }, logLevel: "error", clearScreen: false });
await server.listen();
const browser = await chromium.launch();
try {
  for (const [locale, w, h] of [["it-IT", 1280, 800], ["en-GB", 1366, 768], ["it-IT", 1920, 1080]]) {
    const lang = locale.slice(0, 2);
    const ctx = await browser.newContext({ locale, viewport: { width: w, height: h }, deviceScaleFactor: OUT && w === 1280 ? 2 : 1 });
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(server.resolvedUrls.local[0]);
    await page.waitForSelector(".menu-btn", { timeout: 180000 });
    await page.waitForTimeout(1500);
    const at = `${lang} ${w}×${h}`;
    // a tool chosen: its label at the bottom of the canvas for 10 s; two toasts
    // the pen: its label («Click to add a point…») shows with the cursor on the canvas
    await page.evaluate(async () => {
      const { useStore } = await import("/src/store.ts");
      useStore.getState().setTool("pen");
    });
    const box = await (await page.$(".canvas-wrap")).boundingBox();
    await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.35);
    await page.mouse.move(box.x + box.width * 0.32, box.y + box.height * 0.36);
    await page.evaluate(async (text) => {
      const { useStore } = await import("/src/store.ts");
      useStore.getState().toast(text, "info");
    }, TEXT[lang]);
    await page.waitForTimeout(500);
    const m = await page.evaluate(async () => {
      const { labelTopNow } = await import("/src/nova/core/canvasHint.ts");
      const col = document.querySelector(".toasts");
      const items = [...col.querySelectorAll(".toast")].map((e) => e.getBoundingClientRect());
      return { label: labelTopNow(), colBottom: col.getBoundingClientRect().bottom, lowest: Math.max(...items.map((r) => r.bottom)), n: items.length, h: innerHeight };
    });
    check(m.label !== null, `${at}: the tool's label is at the bottom (top at ${m.label} px)`);
    check(m.n >= 1 && m.lowest <= m.label - 8 + 0.5, `${at}: the lowest toast ends 8 px above the label (${(m.label - m.lowest).toFixed(1)} px)`);
    if (OUT && w === 1280) await page.screenshot({ path: path.join(OUT, `avvisi-sopra-suggerimento-${lang}.png`) });
    // the label gone after 10 s: the column back where it was
    await page.waitForTimeout(10_500);
    const back = await page.evaluate(async () => {
      const { labelTopNow } = await import("/src/nova/core/canvasHint.ts");
      const { useStore } = await import("/src/store.ts");
      useStore.getState().toast("x", "info");
      await new Promise((r) => setTimeout(r, 300));
      return { label: labelTopNow(), bottom: innerHeight - document.querySelector(".toasts").getBoundingClientRect().bottom };
    });
    check(back.label === null && Math.abs(back.bottom - 48) < 1, `${at}: no label, the toasts back at 48 px from the bottom (${back.bottom.toFixed(1)} px)`);
    check(errors.length === 0, `${at}: no errors in the page${errors.length ? ` (${errors.join("; ")})` : ""}`);
    await ctx.close();
  }
} finally {
  await browser.close();
  await server.close();
}
if (failed) {
  console.log(`${failed} failed`);
  process.exit(1);
}
