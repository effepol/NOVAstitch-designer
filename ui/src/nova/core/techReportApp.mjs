// The «Technical report» window in the real app (Chromium; Architect rev 2018–2019).
// A technical build (VITE_NOVA_TECH=1): openTechReport opens the window with the whole text; «Copy» puts exactly
// that text on the clipboard and says so; Esc closes it; with «Apply anyway» open it waits for its answer.
// A release (VITE_NOVA_TECH unset): nothing opens. Italian and British English.
// node ui/src/nova/core/techReportApp.mjs [folder for the screenshots]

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

const SAMPLE = {
  v: 1,
  machine: { logicalCores: 8, usedCores: 1, memoryGB: 8, os: "Windows NT 10.0; Win64; x64" },
  build: { version: "", commit: "" },
  design: { name: "GRAND HOTEL DE LA LUNEL", objects: 14, columns: 52, threads: 3, stitchesBefore: 18234, stitchesAfter: 17980 },
  params: { rounds: 150, tries: 400, stall: 40, candidates: 12, sewThrough: 3, trimOver: 10, thresholds: { overMax: 1, sightMax: 3, touch: 0.9, nodeTol: 0.01 } },
  timing: { graphMs: 41, postmanMs: 2210, rounds: 150, bestRound: 87, candidatesMs: 950, planMeasureMs: 380, totalMs: 3650, engineCalls: 24, netMs: 410 },
  before: { pieces: 3, piecesLen: 7.4, trims: 12, jumps: 5, sight: 21.5, overOk: 4.2, yellows: 2, reds: 0 },
  after: { pieces: 1, piecesLen: 2.1, trims: 9, jumps: 4, sight: 18, overOk: 3.9, yellows: 1, reds: 0 },
  verdict: { keep: "after", reds: [], winner: "stradaA" },
};

const { createServer } = await import(pathToFileURL(path.join(UI, "node_modules/vite/dist/node/index.js")).href);
const serve = async (tech) => {
  if (tech) process.env.VITE_NOVA_TECH = "1";
  else delete process.env.VITE_NOVA_TECH;
  // NOVAstitch (module m, B2): strictPort false, another port when one is taken (checks running at the same time)
  const s = await createServer({ root: UI, configFile: path.join(UI, "vite.config.ts"), server: { port: 0, strictPort: false, hmr: false }, logLevel: "error", clearScreen: false });
  await s.listen();
  return s;
};

const browser = await chromium.launch();
const open = async (server, locale) => {
  const ctx = await browser.newContext({ locale, viewport: { width: 1280, height: 800 }, deviceScaleFactor: OUT ? 2 : 1 });
  await ctx.grantPermissions(["clipboard-read", "clipboard-write"]);
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForSelector(".menu-btn", { timeout: 180000 });
  await page.waitForTimeout(1500);
  return { ctx, page, errors };
};
const report = (page) =>
  page.evaluate(async (s) => {
    const { openTechReport } = await import("/src/nova/core/techReport.ts");
    window.__techDone = false;
    void openTechReport(s).then(() => (window.__techDone = true));
  }, SAMPLE);

try {
  const tech = await serve(true);
  try {
    for (const locale of ["it-IT", "en-GB"]) {
      const lang = locale.slice(0, 2);
      const { ctx, page, errors } = await open(tech, locale);
      const t = await page.evaluate(async () => {
        const { t } = await import("/src/nova/core/i18n.ts");
        return { title: t("core.tech.title"), copy: t("core.tech.copy"), copied: t("core.tech.copied") };
      });
      await report(page);
      const pre = await page.waitForSelector("[data-nova-tech=text]", { timeout: 10000 }).catch(() => null);
      check(!!pre, `${lang}: technical build: the window opens`);
      const text = (await pre?.textContent()) ?? "";
      const dialog = await page.evaluate(() => document.querySelector("[data-nova-tech=text]")?.closest('[data-nova="core"]')?.textContent ?? "");
      check(dialog.includes(t.title), `${lang}: title «${t.title}»`);
      check(/^NOVAstitch Designer \d+\.\d+\.\d+ \(\w{7}\)/.test(text), `${lang}: the first line with version and commit (${text.split("\n")[0]})`);
      check(["[machine]", "[timing]", "postmanMs: 2210", "totalMs: 3650", "winner: stradaA", "thresholds.overMax: 1"].every((r) => text.includes(r)), `${lang}: the sections and the rows`);
      check(/logicalCores: 8/.test(text) && /os: Windows/.test(text), `${lang}: the machine (no app here: r's and the browser's)`);
      const btn = await page.$('[data-nova-anchor="core.tech.copy"]');
      check((await btn?.textContent()) === t.copy, `${lang}: the button «${t.copy}»`);
      if (OUT) await page.screenshot({ path: path.join(OUT, `rapporto-tecnico-${lang}.png`) });
      await btn?.click();
      await page.waitForTimeout(400);
      const clip = await page.evaluate(() => navigator.clipboard.readText());
      check(clip === text, `${lang}: «${t.copy}» puts the whole text on the clipboard (${clip.length} characters)`);
      const body = await page.evaluate(() => document.body.textContent ?? "");
      check(body.includes(t.copied), `${lang}: the message «${t.copied}»`);
      if (OUT) await page.screenshot({ path: path.join(OUT, `rapporto-tecnico-copiato-${lang}.png`) });
      await page.keyboard.press("Escape");
      await page.waitForTimeout(300);
      check(!(await page.$("[data-nova-tech=text]")) && (await page.evaluate(() => window.__techDone)), `${lang}: Esc closes it`);

      // with «Apply anyway» open, the report waits for its answer
      await page.evaluate(async () => {
        const { askApplyAnyway } = await import("/src/nova/core/anyway.tsx");
        window.__anyway = askApplyAnyway("x");
      });
      await page.waitForSelector('[data-nova-anchor="core.anyway.leave"]');
      await report(page);
      await page.waitForTimeout(800);
      check(!(await page.$("[data-nova-tech=text]")), `${lang}: while «Apply anyway» is open, the report waits`);
      await page.click('[data-nova-anchor="core.anyway.leave"]');
      check(!!(await page.waitForSelector("[data-nova-tech=text]", { timeout: 5000 }).catch(() => null)), `${lang}: after the answer it opens`);
      await page.keyboard.press("Escape");
      check(errors.length === 0, `${lang}: no errors in the page${errors.length ? ` (${errors.join("; ")})` : ""}`);
      await ctx.close();
    }
  } finally {
    await tech.close();
  }

  const rel = await serve(false);
  try {
    const { ctx, page, errors } = await open(rel, "it-IT");
    await report(page);
    await page.waitForTimeout(1500);
    check(!(await page.$("[data-nova-tech=text]")) && (await page.evaluate(() => window.__techDone)), "release: nothing opens");
    check(errors.length === 0, "release: no errors in the page");
    await ctx.close();
  } finally {
    await rel.close();
  }
} finally {
  await browser.close();
}
if (failed) {
  console.log(`${failed} failed`);
  process.exit(1);
}
