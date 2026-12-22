// Module p, phase 3: look_at_design on the real window (Chromium, Playwright): the engine's plan of a
// design drawn as a real PNG, its size as asked, «realistic» and «simple» different, a zone; nothing
// changed. Not in `npm test` (the window checks are skipped on GitHub): run it by hand.
//
// Use (from the repository's root; first: npm run wasm):
//   node ui/src/nova/assistente/anteprima.mjs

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

  const out = await page.evaluate(async () => {
    const { useStore } = await import("/src/store.ts");
    const { defaultStitch } = await import("/src/lib/geometry.ts");
    const { blankObject, shapeToolObject } = await import("/src/nova/core/filumObjects.ts");
    const { lookAtDesign } = await import("/src/nova/assistente/tools/preview.ts");
    const S = () => useStore.getState();
    const d0 = S().doc;
    const t = d0.threads[0]?.id ?? "t1";
    const doc = { ...d0, threads: d0.threads.length ? d0.threads : [{ id: "t1", name: "Rosso", color: "#cc0000", brand: "", code: "" }] };
    const sq = blankObject(doc, [shapeToolObject("rect", { x: 20, y: 20, w: 40, h: 20 }, { kind: "rect", radius: 0, sides: 4, inner: 0.5 }).path], defaultStitch("fill"), "Rettangolo", t, "anteprima-a");
    S().setDoc({ ...doc, objects: [sq] }, { history: false });
    S().set({ past: [], future: [] });
    const before = JSON.stringify(S().doc);
    const size = async (b64) => {
      const img = new Image();
      img.src = "data:image/png;base64," + b64;
      await img.decode();
      return [img.naturalWidth, img.naturalHeight];
    };
    const real = await lookAtDesign({ wait_seconds: 60 });
    const simple = await lookAtDesign({ kind: "simple", max_px: 400 });
    const zone = await lookAtDesign({ area: { x: 30, y: 25, w: 10, h: 10 }, max_px: 256 });
    return {
      png: atob(real.image.data).slice(1, 4),
      real: { w: real.width, h: real.height, size: await size(real.image.data), bytes: real.bytes },
      simple: { size: await size(simple.image.data), data: simple.image.data.length },
      zone: { size: await size(zone.image.data) },
      differ: real.image.data !== simple.image.data,
      same: JSON.stringify(S().doc) === before && S().past.length === 0,
    };
  });
  check(out.png === "PNG", "look_at_design: a PNG");
  check(out.real.size[0] === 1024 && out.real.size[1] === out.real.h && out.real.w === 1024, `realistic: 1024 px on the longest side (${out.real.size.join("×")}, ${out.real.bytes} bytes)`);
  check(Math.abs(out.real.size[1] / out.real.size[0] - 22 / 42) < 0.02, "  the design's proportions with its 1 mm margin");
  check(out.simple.size[0] === 400 && out.differ, `simple at 400 px: another picture (${out.simple.size.join("×")})`);
  check(out.zone.size[0] === 256 && out.zone.size[1] === 256, "a 10 × 10 mm zone at 256 px: square");
  check(out.same, "nothing changed, no Undo step");
  check(errors.length === 0, `no errors in the window${errors.length ? ": " + errors.join(" | ") : ""}`);
} finally {
  await browser.close();
  await server.close();
}
if (failed) {
  console.log(`${failed} FAIL`);
  process.exit(1);
}
