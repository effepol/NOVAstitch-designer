// Module 0 (contract rev 2630) — a narrow window, on the real one (Chromium, Playwright): from 900 px, its least width, up,
// in Italian and English, the right panel, the canvas and every button of the bars are inside the window, with each tool
// and with nothing, a lettering or one piece selected.
//
// Use (from the repository's root; first: npm run wasm):
//   node ui/src/nova/core/stretta.mjs

import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(here, "../../../..");
const UI = path.join(REPO, "ui");
const { chromium } = createRequire(path.join(REPO, "package.json"))("playwright");
const WIDTHS = [900, 1000, 1100, 1366];
const TOOLS = ["select", "node", "pen", "satin", "guides", "rect", "gradient", "builder"];

let failed = 0;
const check = (ok, msg) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${msg}`);
  if (!ok) failed++;
};

const { createServer } = await import(pathToFileURL(path.join(UI, "node_modules/vite/dist/node/index.js")).href);
const server = await createServer({ root: UI, configFile: path.join(UI, "vite.config.ts"), server: { port: 0, strictPort: false, hmr: false }, logLevel: "error", clearScreen: false });
await server.listen();
const browser = await chromium.launch();
try {
  for (const locale of ["it-IT", "en-GB"]) {
    const page = await (await browser.newContext({ locale, viewport: { width: 1366, height: 860 } })).newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(server.resolvedUrls.local[0]);
    await page.waitForSelector(".menu-btn", { timeout: 60000 });
    await page.waitForTimeout(1500);
    await page.addStyleTag({ content: ".wide-letters * { letter-spacing: 0.4px !important; }" });
    await page.evaluate(async () => {
      const { createTextAt } = await import("/src/lib/textOps.ts");
      const { useStore } = await import("/src/store.ts");
      window.__store = useStore;
      const s = useStore.getState();
      s.setDialog(null);
      s.set({ doc: { ...s.doc, objects: [] } });
      await createTextAt([s.doc.hoop.width / 2, s.doc.hoop.height / 2], "Tavola", { font: (await import("/src/lib/fonts.ts")).DEFAULT_FONT, size: 20, align: "center" });
    });
    const cases = [["nothing selected", "select", 0], ["the lettering", "select", -1], ...TOOLS.map((t) => [`one piece, ${t}`, t, 1])];
    for (const [name, tool, n] of cases) {
      await page.evaluate(([tool, n]) => {
        const s = window.__store.getState(), ids = s.doc.objects.map((o) => o.id);
        s.setTool(tool);
        s.set({ editingText: null, selection: n < 0 ? ids : ids.slice(0, n) });
      }, [tool, n]);
      // the least width again with wider letters: each system has its own font (CI's cut a button that fitted here)
      for (const [width, wide] of [...WIDTHS.map((w) => [w, false]), [WIDTHS[0], true]]) {
        await page.setViewportSize({ width, height: 860 });
        await page.evaluate((on) => document.documentElement.classList.toggle("wide-letters", on), wide);
        await page.waitForTimeout(150);
        const m = await page.evaluate(() => {
          const box = (e) => e.getBoundingClientRect(), W = window.innerWidth, out = [];
          const inside = (e, r, what) => {
            const b = box(e);
            if (b.width && (b.right > Math.min(W, r) + 1 || b.left < -1)) out.push(`${what} ${Math.round(b.left)}–${Math.round(b.right)}`);
          };
          for (const s of [".side-panel.inspector", ".canvas-wrap", ".viewmodes"]) {
            const e = document.querySelector(s);
            if (e) inside(e, W, s);
            else out.push(`${s} missing`);
          }
          // a button cut by its own group counts too
          for (const bar of document.querySelectorAll(".menubar, .titlebar, .contextbar, .bottombar"))
            for (const e of bar.querySelectorAll("button, select, input"))
              inside(e, Math.min(box(bar).right, e.closest(".seg") ? box(e.closest(".seg")).right : W), `${bar.className.split(" ").pop()}: ${e.getAttribute("aria-label") || e.title || e.textContent}`);
          return { out, canvas: Math.round(box(document.querySelector(".canvas-wrap")).width) };
        });
        check(m.out.length === 0 && m.canvas >= 250, `${locale} ${width} px${wide ? ", wider letters" : ""}, ${name}: all inside, canvas ${m.canvas} px${m.out.length ? ` (${m.out.slice(0, 6).join("; ")})` : ""}`);
      }
    }
    check(errors.length === 0, `${locale}: no error in the page ${errors.slice(0, 2).join(" | ")}`);
    await page.context().close();
  }
} finally {
  await browser.close();
  await server.close();
}
console.log(failed ? `${failed} FAILED` : "narrow window: ok");
process.exit(failed ? 1 : 0);
