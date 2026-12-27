// Modulo q (B71, PR 7): esportare e installare un font sull'interfaccia vera (Chromium, Playwright), col motore vero.
//
// Uso (dalla radice del repository; prima: npm run wasm):
//   node ui/src/nova/font-creator/interfaccia.mjs
// NOVA_FONT: la cartella di un font (font.json, ltr.svg); senza, un font piccolo fatto qui. Le foto vanno in NOVA_Q_DIR,
// o in <tmp>/nova-q-font. La cartella FONT e i file scritti stanno nella memoria della pagina.

import { createRequire } from "node:module";
import { mkdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(here, "../../../..");
const UI = path.join(REPO, "ui");
const OUT = process.env.NOVA_Q_DIR ? path.resolve(process.env.NOVA_Q_DIR) : path.join(tmpdir(), "nova-q-font");
mkdirSync(OUT, { recursive: true });
const { chromium } = createRequire(path.join(REPO, "package.json"))("playwright");

let failed = 0;
const check = (ok, msg) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${msg}`);
  if (!ok) failed++;
};

const { createServer } = await import(pathToFileURL(path.join(UI, "node_modules/vite/dist/node/index.js")).href);
const server = await createServer({ root: UI, configFile: path.join(UI, "vite.config.ts"), server: { port: 0, strictPort: false, hmr: false }, logLevel: "error", clearScreen: false });
await server.listen();
const browser = await chromium.launch();
const page = await (await browser.newContext({ locale: "it-IT", viewport: { width: 1366, height: 860 }, deviceScaleFactor: 2 })).newPage();
page.setDefaultTimeout(20000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("dialog", (d) => d.accept());
// la finestra «Salva con nome» è del sistema: qui il file resta nella pagina
await page.route("**/src/lib/platform.ts*", async (route) => {
  const r = await route.fetch();
  await route.fulfill({ response: r, body: (await r.text()).replace("export async function saveFile(", "export async function saveFile(name, bytes) { (window.__files ??= {})[name] = bytes; return name; }\nasync function _saveFile(") });
});
const shot = async (name, where = page) => {
  // il pannello intero, senza scorrere
  if (where === panel) await page.setViewportSize({ width: 1366, height: 1700 });
  await page.waitForTimeout(400);
  await where.screenshot({ path: path.join(OUT, `${name}.png`) });
  if (where === panel) await page.setViewportSize({ width: 1366, height: 860 });
};
const panel = page.locator('[data-nova-anchor="k.panel"]');
const stop = page.locator('[data-nova-anchor="core.progress.stop"]');
const bar = page.locator('[data-nova-anchor="core.progress.bar"]');
const files = () => page.evaluate(() => Object.keys(window.__files ?? {}));
const font = () => page.evaluate(() => Object.fromEntries([...window.__store].filter(([k]) => k.startsWith("FONT/")).map(([k, v]) => [k, v.length])));

try {
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForSelector(".menu-btn", { timeout: 60000 });
  await page.waitForTimeout(1500);
  const given = process.env.NOVA_FONT ? ["font.json", "ltr.svg"].map((n) => [n, [...readFileSync(path.join(process.env.NOVA_FONT, n))]]) : null;
  const name = await page.evaluate(async (given) => {
    const files = (window.__store = new Map());
    const dirs = () => new Set([...files.keys()].flatMap((f) => f.split("/").slice(0, -1).map((_, i, a) => a.slice(0, i + 1).join("/"))));
    const store = {
      mkdir: async () => {},
      write: async (f, d) => void files.set(f, d.slice()),
      read: async (f) => files.get(f)?.slice() ?? null,
      list: async (dir) => {
        const all = dirs();
        if (!all.has(dir)) return null;
        const inside = (x) => x.startsWith(`${dir}/`) && !x.slice(dir.length + 1).includes("/");
        return [...[...all].filter(inside).map((x) => ({ name: x.slice(dir.length + 1), isDirectory: true })), ...[...files.keys()].filter(inside).map((x) => ({ name: x.slice(dir.length + 1), isDirectory: false }))];
      },
      remove: async (f) => void files.delete(f),
      rename: async (a, b) => (files.set(b, files.get(a)), void files.delete(a)),
      reveal: async () => {},
    };
    const s = await import("/src/nova/font-creator/session.ts");
    const { newFont, emptyGlyph } = await import("/src/nova/font-creator/model.ts");
    const { defaultStitch } = await import("/src/lib/geometry.ts");
    s.setFontStore(() => store);
    s.enterFontCreator();
    if (given) {
      for (const [n, b] of given) files.set(`FONT/Dato/${n}`, new Uint8Array(b));
      await s.openSaved("Dato");
    } else {
      const f = newFont();
      f.info = { ...f.info, name: "Prova", font_license: "OFL" };
      const satin = (id, x0, y0, x1, y1, w) => {
        const d = Math.hypot(x1 - x0, y1 - y0);
        const [nx, ny] = [(-(y1 - y0) / d) * (w / 2), ((x1 - x0) / d) * (w / 2)];
        const rail = (k) => ({ closed: false, nodes: [{ p: [x0 + k * nx, y0 + k * ny] }, { p: [x1 + k * nx, y1 + k * ny] }] });
        return { id, name: "", thread: f.threads[0].id, visible: true, locked: false, trimAfter: false, stopAfter: false, stitch: defaultStitch("satin"), paths: [rail(1), rail(-1)] };
      };
      const letter = (objects) => ({ ...emptyGlyph(), status: "done", objects });
      f.glyphs = {
        E: letter([satin("a", 1, 0, 1, -15, 2), satin("b", 1, -14, 8, -14, 1.6), satin("c", 1, -7.5, 7, -7.5, 1.6), satin("d", 1, -1, 8, -1, 1.6)]),
        // a colonne intere resta del filo in vista: il programma ne divide una
        H: letter([satin("a", 2.17, 0, 2.17, -15, 2.1), satin("b", 3.21, -8, 10.78, -8, 1.76), satin("c", 11.82, -15, 11.82, 0, 2.1)].map((o) => ({ ...o, stitch: { ...o.stitch, pullComp: 0.4, contourUnderlay: true, centerWalk: false } }))),
        L: letter([{ ...satin("a", 1, -15, 1, 0, 2), start: [1, -15] }, satin("b", 1, -0.8, 7, -0.8, 1.6)]),
      };
      s.startFont(f, null);
    }
    s.goTappa("save");
    await s.saveCurrent();
    return String(s.session().font.info.name);
  }, given);
  await panel.waitFor();
  // l'autore, scritto dalla persona nella tappa 1
  await page.evaluate(async () => (await import("/src/nova/font-creator/session.ts")).goTappa("setup"));
  const author = page.locator('[data-nova-anchor="k.author"]');
  check((await author.inputValue()) === "", "«Autore» è vuoto finché non lo scrive la persona");
  await author.fill("Bottega Ricami");
  await shot("0-autore", panel);
  await page.evaluate(async () => {
    const s = await import("/src/nova/font-creator/session.ts");
    s.goTappa("save");
    await s.saveCurrent();
  });
  await shot("1-salvare-e-condividere");
  await shot("1-pannello", panel);

  // un font già fatto ha un punto su quasi ogni lettera: li sceglie il programma
  if (given) {
    await page.locator('[data-nova-anchor="k.allEnds"] button', { hasText: "Automatici" }).click();
    await page.evaluate(async () => (await import("/src/nova/font-creator/session.ts")).saveCurrent());
    await shot("1-automatici", panel);
  }
  const click = (a) => page.locator(`[data-nova-anchor="${a}"]`).click();
  await click("k.nsd");
  await stop.waitFor();
  if (given) await page.waitForFunction(() => +(document.querySelector('[data-nova-anchor="core.progress.bar"]')?.getAttribute("value") ?? 0) > 0.15, null, { timeout: 600000 });
  await shot("2-barra");
  if (await stop.count()) await stop.click().catch(() => {});
  await page.waitForFunction(async () => !(await import("/src/nova/font-creator/session.ts")).session().busy);
  // le lettere già calcolate, scritte accanto al font
  const kept = () => page.evaluate(() => {
    const [, bytes] = [...window.__store].find(([k]) => k.endsWith("/font-recipes.json")) ?? [];
    return bytes ? JSON.parse(new TextDecoder().decode(bytes)) : {};
  });
  const before = await kept();
  if (given) {
    check(!(await files()).length, "Stop: nessun file scritto");
    check(Object.keys(before).length > 0, `Stop: le lettere già calcolate restano (${Object.keys(before).length})`);
    await shot("2-interrotto", panel);
  }

  await click("k.nsd");
  await page.locator('[data-nova-anchor="k.exported"]').waitFor({ timeout: 1800000 });
  check(!(await bar.count()), "la finestra con la barra si chiude da sola");
  const all = await kept();
  // le strade già trovate restano; l'ultimo passaggio può aggiungerne
  const same = (n) => {
    const now = new Map(all[n]?.routes);
    return all[n]?.key === before[n].key && before[n].routes.every(([k, r]) => now.has(k) && JSON.stringify(now.get(k)) === JSON.stringify(r));
  };
  const lost = Object.keys(before).filter((n) => !same(n));
  check(!lost.length, `riprese com'erano, poi le altre (${Object.keys(all).length} in tutto) ${lost.join(" ")}`);
  check((await files()).some((n) => n.endsWith(".nsd")), `esportato: ${(await files()).join(", ")}`);
  await shot("3-esportato", panel);
  // le colonne divise (B123): quante lettere, e nella lettera aperta il segno; niente da scegliere
  const count = page.locator('[data-nova-anchor="k.exported.divided"]');
  if (await count.count()) {
    check(/Lettere cucite in più volte: \d+/.test(await count.innerText()), `il conto: ${(await count.innerText()).replace(/\s+/g, " ")}`);
    await count.locator("button").first().click();
    const note = page.locator('[data-nova-anchor="k.stretches"]');
    await note.waitFor();
    check((await note.innerText()).includes("si cuc") && !(await note.locator("button, input").count()), "la lettera aperta lo dice, e non c'è niente da scegliere");
    await shot("3-colonna-divisa");
    await page.evaluate(async () => (await import("/src/nova/font-creator/session.ts")).goTappa("save"));
  } else check(!!given, "la «H» di prova ha una colonna divisa");
  // tutto di fila, senza niente di conservato: lo stesso file, a parte il numero della versione
  const nsd = () => page.evaluate(() => new TextDecoder().decode(Object.entries(window.__files).find(([n]) => n.endsWith(".nsd"))[1]).replace(/"rev": ?\d+/, ""));
  const resumed = await nsd();
  await page.evaluate(() => {
    for (const k of [...window.__store.keys()]) if (k.endsWith("/font-recipes.json")) window.__store.delete(k);
    window.__files = {};
  });
  const t1 = Date.now();
  await click("k.nsd");
  await page.waitForFunction(() => Object.keys(window.__files ?? {}).some((n) => n.endsWith(".nsd")), null, { timeout: 1800000 });
  const whole = await nsd();
  check(resumed === whole, `interrotto e ripreso: lo stesso file che tutto di fila (${whole.length} caratteri, ${Math.round((Date.now() - t1) / 1000)} s)`);
  const t0 = Date.now();
  await click("k.zip");
  await page.waitForFunction(() => Object.keys(window.__files ?? {}).some((n) => n.endsWith(".zip")), null, { timeout: 1800000 });
  console.log(`     lo zip, con i percorsi già calcolati: ${Date.now() - t0} ms`);

  // la lettera aperta: inizio e fine
  await page.evaluate(async () => {
    const s = await import("/src/nova/font-creator/session.ts");
    const { pointSet } = await import("/src/nova/font-creator/recipe/hand.ts");
    s.goTappa("letters");
    const g = s.session().font.glyphs;
    s.openCell(Object.keys(g).find((c) => pointSet(g[c].objects, "start")) ?? Object.keys(g).find((c) => g[c].objects.length));
  });
  await page.locator('[data-nova-anchor="k.ends"]').scrollIntoViewIfNeeded();
  await shot("4-inizio-e-fine", panel);

  // installarlo: accanto al font fatto qui, poi un'altra versione
  const drop = (rev) =>
    page.evaluate(async (rev) => {
      const [name, bytes] = Object.entries(window.__files).find(([n]) => n.endsWith(".nsd"));
      let text = new TextDecoder().decode(bytes);
      if (rev) text = text.replace(/"rev": ?\d+/, `"rev":${rev}`).replace(/"advance": ?[\d.]+/, '"advance":9');
      const dt = new DataTransfer();
      dt.items.add(new File([text], name));
      document.querySelector(".menu-btn").dispatchEvent(new DragEvent("drop", { dataTransfer: dt, bubbles: true, cancelable: true }));
    }, rev);
  const own = await font();
  const win = page.locator(".dialog", { hasText: "Font da installare" });
  await drop(0);
  await win.waitFor();
  await shot("5-installa", win);
  check((await win.innerText()).includes("Autore: Bottega Ricami"), "la finestra dice l'autore");
  await win.locator('[data-k-nsd="both"]').click();
  await win.waitFor({ state: "detached" });
  await page.waitForTimeout(500);
  const after = await font();
  check(Object.keys(own).every((k) => after[k] === own[k]) && !!after[`FONT/${name} (2).nsd`], `installato accanto al font fatto qui, che non cambia (${Object.keys(after).join(", ")})`);
  const licences = await page.evaluate((name) => [`FONT/${name}/LICENSE`, `FONT/${name} (2).LICENSE.txt`].map((k) => [...(window.__store.get(k) ?? [])].join()), name);
  check(licences[0].length > 0 && licences[0] === licences[1], "la licenza accanto al font installato: identica byte per byte a quella del font");
  await drop(9);
  await win.waitFor();
  check((await win.locator("[data-k-nsd]").allTextContents()).join() === "Sostituisci,Tieni tutti e due,Annulla", "un'altra versione: i tre bottoni");
  await shot("6-altra-versione", win);
  await win.locator('[data-k-nsd="cancel"]').click();
  await win.waitFor({ state: "detached" });
  check(JSON.stringify(await font()) === JSON.stringify(after), "«Annulla» non scrive niente");
  check(!errors.length, `nessun errore nella pagina ${errors.join(" | ")}`);
} finally {
  await browser.close();
  await server.close();
}
console.log(`foto in ${OUT}`);
if (failed) process.exit(1);
