// Module 0 — «Optimize design» in the real window (Chromium, Playwright; the human decision-maker, rev 1971, 2031/2034):
// the confirmation (band «Changes the whole design», the time it can take; Cancel leaves everything as it was), then
// «Optimizing…» over the design while r's worker computes. Meanwhile nothing changes the
// design: keys (Delete, Ctrl+Z, Ctrl+A, Ctrl+D, Ctrl+V, arrows), the menus, the canvas, the wheel. Stop ends
// the worker and leaves the design identical (no Undo step); at the end the window closes by itself and the
// result is applied. r's worker runs for real; its answer is held back until the check lets it through.
// «De-optimise» on the bar on an optimised design (another colour) and its window after changes.
// Screenshots of the windows, Italian and English, into OUT (optional).
//
// Use (from the repository's root; first: npm run wasm):
//   node ui/src/nova/core/avvisiApp.mjs [OUT]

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

// r's worker, its answer held until window.__release()
const HOLD = () => {
  const Real = window.Worker;
  window.__held = [];
  window.__terminated = 0;
  window.__release = () => {
    for (const f of window.__held.splice(0)) f();
  };
  window.Worker = class extends Real {
    constructor(url, opts) {
      super(url, opts);
      if (!String(url).includes("stradaA")) return;
      let handler = null;
      // window.__verdict: the net's verdict forced (rev 1987, «Apply anyway» either way)
      super.onmessage = (e) => {
        if (window.__verdict && e.data?.ok) e.data.report.verdict = window.__verdict;
        window.__held.push(() => handler?.call(this, e));
      };
      Object.defineProperty(this, "onmessage", { get: () => handler, set: (f) => (handler = f) });
    }
    terminate() {
      if (window.__held) window.__terminated++;
      super.terminate();
    }
  };
};

const { createServer } = await import(pathToFileURL(path.join(UI, "node_modules/vite/dist/node/index.js")).href);
// NOVAstitch (module m, B2): strictPort false, another port when one is taken (checks running at the same time)
const server = await createServer({ root: UI, configFile: path.join(UI, "vite.config.ts"), server: { port: 0, strictPort: false, hmr: false }, logLevel: "error", clearScreen: false });
await server.listen();
const browser = await chromium.launch();
try {
  for (const locale of ["it-IT", "en-GB"]) {
    const lang = locale.slice(0, 2);
    const ctx = await browser.newContext({ locale, viewport: { width: 1280, height: 800 }, deviceScaleFactor: OUT ? 2 : 1 });
    await ctx.addInitScript(HOLD);
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(server.resolvedUrls.local[0]);
    await page.waitForSelector(".menu-btn", { timeout: 180000 });
    await page.waitForTimeout(2500);
    const state = () =>
      page.evaluate(async () => {
        const { useStore } = await import("/src/store.ts");
        const s = useStore.getState();
        return { doc: JSON.stringify(s.doc), past: s.past?.length ?? 0, sel: s.selection.length };
      });
    const texts = await page.evaluate(async () => {
      const { t } = await import("/src/nova/core/i18n.ts");
      return { band: t("core.confirm.band"), time: t("core.confirm.optimize.time"), cancel: t("core.confirm.cancel"), title: t("core.progress.optimize.title"), stop: t("core.progress.stop") };
    });
    // one object selected: Delete, arrows and Ctrl+D would change the design
    await page.evaluate(async () => {
      const { useStore } = await import("/src/store.ts");
      useStore.setState({ selection: [useStore.getState().doc.objects[0].id] });
    });
    const start = async () => {
      await page.evaluate(async () => {
        const A = await import("/src/lib/actions.ts");
        void A.optimizeOrder();
      });
      await page.waitForSelector('[data-nova-anchor="core.confirm.optimize.go"]', { timeout: 10000 });
    };

    // the confirmation: Cancel leaves everything as it was
    const before = await state();
    await start();
    const body = await page.textContent(".dialog-body");
    check(body.includes(texts.band) && body.includes(texts.time) && !(await page.$('.dialog input[type="checkbox"]')), `${lang}: the confirmation: «⚠ ${texts.band}», the time it can take, no «Don't show again»`);
    if (OUT) await page.screenshot({ path: path.join(OUT, `conferma-ottimizza-${lang}.png`) });
    await page.click('[data-nova-anchor="core.confirm.cancel"]');
    await page.waitForSelector('[data-nova-anchor="core.confirm.optimize.go"]', { state: "detached" });
    await page.waitForTimeout(300);
    const cancelled = await state();
    check(cancelled.doc === before.doc && cancelled.past === before.past && !(await page.$('[data-nova-anchor="core.progress.stop"]')), `${lang}: «${texts.cancel}»: nothing runs, the design as it was, no Undo step`);

    // confirmed, then Stop
    await start();
    await page.click('[data-nova-anchor="core.confirm.optimize.go"]');
    await page.waitForSelector('[data-nova-anchor="core.progress.stop"]', { timeout: 10000 });
    await page.waitForSelector('[data-nova-anchor="core.confirm.optimize.go"]', { state: "detached" });
    check((await page.locator('.dialog:has([data-nova-anchor="core.progress.stop"]) h2').textContent()) === texts.title, `${lang}: «${texts.title}» over the design`);
    const t0 = await page.textContent('[data-nova-anchor="core.progress.elapsed"]');
    for (const k of ["Delete", "Backspace", "Control+z", "Control+a", "Control+d", "Control+v", "ArrowLeft", "Shift+ArrowUp"]) await page.keyboard.press(k);
    // the Edit menu and the Undo button in the bar, by where they are
    for (const sel of [".menu-btn >> nth=1", `.menubar .icon-btn >> nth=1`]) {
      const b = await page.locator(sel).boundingBox();
      if (b) await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
    }
    await page.mouse.move(900, 450);
    await page.mouse.down();
    await page.mouse.move(980, 520, { steps: 5 });
    await page.mouse.up();
    await page.mouse.wheel(0, -400);
    const menuOpen = await page.$(".menu-btn.open, .menubar .menu");
    await page.waitForTimeout(1300);
    const during = await state();
    check(during.doc === before.doc && during.past === before.past, `${lang}: keys, menus, canvas and wheel during the calculation: the design is identical, no Undo step`);
    check(!menuOpen, `${lang}: the menus do not open during the calculation`);
    check(!!(await page.$('[data-nova-anchor="core.progress.stop"]')), `${lang}: a click beside the window does not close it`);
    check((await page.textContent('[data-nova-anchor="core.progress.elapsed"]')) !== t0, `${lang}: the time gone by runs`);
    if (OUT) await page.screenshot({ path: path.join(OUT, `in-corso-${lang}.png`) });
    await page.click('[data-nova-anchor="core.progress.stop"]');
    await page.waitForTimeout(400);
    const stopped = await state();
    check(!(await page.$('[data-nova-anchor="core.progress.stop"]')) && (await page.evaluate(() => window.__terminated)) >= 1, `${lang}: Stop closes the window and ends r's worker`);
    check(stopped.doc === before.doc && stopped.past === before.past, `${lang}: after Stop the design is identical, no Undo step`);
    await page.evaluate(() => window.__release());
    await page.waitForTimeout(300);
    check((await state()).doc === before.doc, `${lang}: nothing arrives after Stop`);

    // confirmed again: the window closes by itself with the result
    // this run applies its result (r's net forced to «after»)
    await page.evaluate(() => (window.__verdict = { keep: "after", reds: [] }));
    await start();
    await page.click('[data-nova-anchor="core.confirm.optimize.go"]');
    await page.waitForSelector('[data-nova-anchor="core.progress.stop"]', { timeout: 10000 });
    await page.waitForSelector('[data-nova-anchor="core.confirm.optimize.go"]', { state: "detached", timeout: 5000 });
    check(!!(await page.$('[data-nova-anchor="core.progress.stop"]')), `${lang}: confirmed: «${texts.title}»`);
    await page.waitForFunction(() => window.__held.length > 0, null, { timeout: 300000 });
    const ready = await state();
    await page.evaluate(() => window.__release());
    await page.waitForSelector('[data-nova-anchor="core.progress.stop"]', { state: "detached", timeout: 10000 });
    const after = await state();
    const applied = after.past === ready.past + 1;
    check(applied && !(await page.$('[data-nova-anchor="core.anyway.apply"]')), `${lang}: at the end the window closes by itself and the result is applied in one Undo step`);
    // rev 1987: left as it is without a red, r's message stays in a window: «Leave as it is» / «Apply anyway»
    const anyway = await page.evaluate(async () => {
      const { t } = await import("/src/nova/core/i18n.ts");
      return { title: t("core.anyway.title"), apply: t("core.anyway.apply"), leave: t("core.anyway.leave") };
    });
    const runKept = async (verdict) => {
      await page.evaluate((v) => (window.__verdict = v), verdict);
      await start();
      await page.click('[data-nova-anchor="core.confirm.optimize.go"]');
      await page.waitForFunction(() => window.__held.length > 0, null, { timeout: 300000 });
      const r = await state();
      await page.evaluate(() => window.__release());
      await page.waitForSelector('[data-nova-anchor="core.progress.stop"]', { state: "detached", timeout: 10000 });
      return r;
    };
    const worse = { keep: "before", why: "worse", by: "trims", reds: [] };
    const same = { keep: "before", why: "same", reds: [] };
    let kept = await runKept(same);
    await page.waitForSelector('[data-nova-anchor="core.anyway.apply"]', { timeout: 10000 });
    check((await page.locator('.dialog:has([data-nova-anchor="core.anyway.apply"]) h2').textContent()) === anyway.title, `${lang}: left as it is: r's message stays in the window «${anyway.title}», after «${texts.title}» has closed`);
    check((await page.textContent('[data-nova-anchor="core.anyway.apply"]')) === anyway.apply && (await page.textContent('[data-nova-anchor="core.anyway.leave"]')) === anyway.leave, `${lang}: buttons «${anyway.apply}» and «${anyway.leave}»`);
    await page.waitForTimeout(4500);
    check(!!(await page.$('[data-nova-anchor="core.anyway.apply"]')), `${lang}: the message stays until one chooses (4.5 s later still there)`);
    let now = await state();
    check(now.doc === kept.doc && now.past === kept.past, `${lang}: while it waits the design is as it was, no Undo step`);
    if (OUT) await page.screenshot({ path: path.join(OUT, `applica-lo-stesso-${lang}.png`) });
    await page.keyboard.press("Escape");
    await page.waitForSelector('[data-nova-anchor="core.anyway.apply"]', { state: "detached", timeout: 5000 });
    now = await state();
    check(now.doc === kept.doc && now.past === kept.past, `${lang}: Esc = «${anyway.leave}»: the design as it was, no Undo step`);
    kept = await runKept(worse);
    await page.waitForSelector('[data-nova-anchor="core.anyway.leave"]', { timeout: 10000 });
    await page.click('[data-nova-anchor="core.anyway.leave"]');
    await page.waitForSelector('[data-nova-anchor="core.anyway.apply"]', { state: "detached", timeout: 5000 });
    now = await state();
    check(now.doc === kept.doc && now.past === kept.past, `${lang}: «${anyway.leave}»: the design as it was, no Undo step`);
    kept = await runKept(worse);
    await page.waitForSelector('[data-nova-anchor="core.anyway.apply"]', { timeout: 10000 });
    await page.click('[data-nova-anchor="core.anyway.apply"]');
    await page.waitForSelector('[data-nova-anchor="core.anyway.apply"]', { state: "detached", timeout: 5000 });
    now = await state();
    check(now.past === kept.past + 1, `${lang}: «${anyway.apply}»: the optimised design, one Undo step`);
    await page.evaluate(async () => (await import("/src/store.ts")).useStore.getState().undo());
    check((await state()).doc === kept.doc, `${lang}: Undo brings the design back as it was`);
    kept = await runKept({ keep: "before", why: "red", reds: ["X"] });
    await page.waitForTimeout(800);
    now = await state();
    check(!(await page.$('[data-nova-anchor="core.anyway.apply"]')) && now.doc === kept.doc && now.past === kept.past, `${lang}: with a red, no window and no «${anyway.apply}»: the design as it was`);
    await page.evaluate(() => (window.__verdict = null));
    // rev 2034: «De-optimise» on the bar, in another colour, on a design r says is optimised; its window after changes.
    // A stand-in for r's registration (isOptimized always true): the messages of the runs above are cleared first, so
    // that no «left as it is» from them shows beside a «De-optimise» they did not cause.
    await page.evaluate(async () => (await import("/src/store.ts")).useStore.setState({ toasts: [] }));
    const de = await page.evaluate(async () => {
      const B = await import("/src/nova/core/optimizeButton.ts");
      const C = await import("/src/nova/core/confirmWhole.tsx");
      const { t } = await import("/src/nova/core/i18n.ts");
      window.__deAnswers = [];
      window.__offDe = B.registerDeoptimize({ isOptimized: () => true, run: async () => void window.__deAnswers.push(await C.confirmWholeDesign("deoptimize", { editedSince: true })) });
      return { button: t("core.deoptimize.button"), lost: t("core.confirm.band_lost") };
    });
    await page.waitForSelector('[data-nova-anchor="core.deoptimize.button"]', { timeout: 5000 });
    const deBtn = page.locator('[data-nova-anchor="core.deoptimize.button"]');
    const deStyle = await deBtn.evaluate((b) => ({ text: b.textContent, color: getComputedStyle(b).color }));
    const optStyle = await page.evaluate(() => getComputedStyle(document.querySelector(".btn.ghost")).color);
    check(deStyle.text.includes(de.button) && deStyle.color !== optStyle, `${lang}: «${de.button}» on the bar, in another colour (${deStyle.color})`);
    if (OUT) {
      // the whole bar (1920 px wide), the button's end of it
      await page.setViewportSize({ width: 1920, height: 800 });
      await page.waitForTimeout(300);
      const b = await deBtn.boundingBox();
      const x = Math.max(0, Math.min(b.x + b.width + 160, 1920) - 760);
      await page.screenshot({ path: path.join(OUT, `pulsante-deottimizza-${lang}.png`), clip: { x, y: 0, width: 760, height: 120 } });
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.waitForTimeout(300);
    }
    await deBtn.click();
    await page.waitForSelector('[data-nova-anchor="core.confirm.deoptimize.go"]', { timeout: 5000 });
    check((await page.textContent(".dialog-body")).includes(de.lost) && (await page.evaluate(() => document.activeElement?.getAttribute("data-nova-anchor"))) === "core.confirm.cancel", `${lang}: after changes: «${de.lost}», Cancel focused`);
    if (OUT) await page.screenshot({ path: path.join(OUT, `conferma-deottimizza-modifiche-${lang}.png`) });
    await page.keyboard.press("Enter");
    await page.waitForSelector('[data-nova-anchor="core.confirm.deoptimize.go"]', { state: "detached", timeout: 5000 });
    await page.waitForTimeout(100);
    check((await page.evaluate(() => window.__deAnswers.join())) === "cancelled", `${lang}: Enter there = Cancel ("cancelled")`);
    await page.evaluate(() => window.__offDe());
    await page.waitForSelector('[data-nova-anchor="core.deoptimize.button"]', { state: "detached", timeout: 5000 });
    // the same keys with no calculation running do change the design: it was the window that held them
    await page.evaluate(async () => {
      const { useStore } = await import("/src/store.ts");
      useStore.setState({ selection: [useStore.getState().doc.objects[0].id] });
    });
    await page.mouse.click(5, 790);
    await page.keyboard.press("Delete");
    await page.waitForTimeout(300);
    check((await state()).doc !== after.doc, `${lang}: with no calculation running, Delete does remove the selected object (the check is real)`);
    check(errors.length === 0, `${lang}: no errors in the page${errors.length ? ` (${errors.join(" | ")})` : ""}`);
    await ctx.close();
  }
} finally {
  await browser.close();
  await server.close();
}
if (failed) {
  console.log(`${failed} check(s) failed`);
  process.exit(1);
}
