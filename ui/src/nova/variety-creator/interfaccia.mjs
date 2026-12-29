// Modulo q: il Varietà Creator sull'interfaccia vera (Chromium, Playwright),
// col motore vero in WebAssembly, come ui/src/nova/presets/interfaccia.mjs.
//
// Uso (dalla radice del repository; prima: npm run wasm):
//   node ui/src/nova/variety-creator/interfaccia.mjs
// Le foto vanno in NOVA_Q_DIR, o in <tmp>/nova-q-interfaccia.

import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(here, "../../../..");
const UI = path.join(REPO, "ui");
const OUT = process.env.NOVA_Q_DIR ? path.resolve(process.env.NOVA_Q_DIR) : path.join(tmpdir(), "nova-q-interfaccia");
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
const page = await (await browser.newContext({ locale: "it-IT", viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 2 })).newPage();
page.setDefaultTimeout(15000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("dialog", (d) => d.accept());
const start = async () => {
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForSelector(".menu-btn", { timeout: 60000 });
  await page.waitForTimeout(2000);
};
const store = (fn, arg) => page.evaluate(async ({ src, arg }) => new Function("m", "arg", `return (${src})(m, arg)`)({ ...(await import("/src/store.ts")), ...(await import("/src/lib/geometry.ts")) }, arg), { src: fn.toString(), arg });
const work = () => page.evaluate(async () => {
  const { draft, step, past, mine, message } = (await import("/src/nova/variety-creator/session.ts")).varietySession.get();
  return { data: draft?.data, name: draft?.name, step, past: past.length, mine: mine.map((p) => p.name), message };
});
const panel = page.locator('.props[data-nova="q"]');
const button = (name) => panel.getByRole("button", { name, exact: true });
const tab = (name) => panel.getByRole("tab", { name, exact: true });
const shot = async (name) => {
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(OUT, `${name}.png`) });
};
const open = async () => {
  await page.locator(".menu-btn", { hasText: "Strumenti" }).click();
  await page.getByText("Varietà Creator", { exact: true }).first().click();
  await panel.waitFor();
};
try {
  await start();
  await store((m) => {
    const thread = m.useStore.getState().doc.threads[0]?.id ?? "t1";
    const o = (id, x, kind, extra) => ({ id, name: id, thread, visible: true, locked: false, trimAfter: false, stopAfter: false, paths: [m.rectPath(x, 20, 30, 30)], stitch: { ...m.defaultStitch(kind), ...extra } });
    m.useStore.getState().addObjects([o("tatami", 15, "fill"), o("casuale", 55, "fill", { lengthRange: [2, 4], offsetRange: [0, 1] })]);
    m.useStore.setState({ past: [], future: [], selection: [] });
  });
  await open();
  check(await button("Nuova per tatami").isVisible(), "Strumenti › Varietà Creator apre il pannello, il disegno resta aperto");
  await panel.locator("summary", { hasText: "Copia di una varietà" }).click();
  await page.waitForTimeout(1500);
  check((await panel.locator("details li svg").count()) >= 12, "le varietà NOVAstitch con le loro figure");
  const base = panel.locator("[data-q-base-list]");
  const rows = () => base.locator("li").count();
  check((await rows()) === 111, "tutte quelle del programma");
  await panel.locator("[data-q-base-family]").selectOption("animal");
  const animals = await rows();
  await panel.locator("[data-q-base-family]").selectOption("");
  await panel.locator("[data-q-base-search]").fill("animali");
  check(animals > 1 && (await rows()) === animals, `per famiglia e cercandola per nome: le stesse ${animals}`);
  await shot("1b-animali");
  await panel.locator("[data-q-base-search]").fill("zzzz");
  check((await rows()) === 0 && /Nessuna varietà/.test(await base.innerText()), "nessun risultato: lo dice");
  await panel.locator("[data-q-base-search]").fill("");
  await shot("1-apri");

  await button("Nuova per tatami").click();
  await page.waitForTimeout(600);
  check((await panel.locator("[data-q-sample] svg").count()) === 1, "il campione è cucito");
  const first = await panel.locator("[data-q-sample]").innerHTML();
  const row = await panel.locator('[data-q-row="1"] rect').boundingBox();
  await page.mouse.move(row.x + 100, row.y + row.height / 2);
  await page.mouse.down();
  await page.mouse.move(row.x + 100 + row.width / 12, row.y + row.height / 2, { steps: 5 }); // 1 mm of 12, a quarter of 4 mm
  await page.mouse.up();
  await page.waitForTimeout(600);
  let w = await work();
  check(JSON.stringify(w.data.offsetPattern) === "[0,0.75]" && w.past === 1, `una riga trascinata: un passo solo (${JSON.stringify(w.data.offsetPattern)})`);
  check((await panel.locator("[data-q-sample]").innerHTML()) !== first, "e il campione cambia");
  await page.keyboard.press("ArrowLeft");
  check((await work()).data.offsetPattern[1] === 0.7, "le frecce spostano la riga");
  const docPast = await store((m) => m.useStore.getState().past.length);
  await page.keyboard.press("Control+z");
  await page.keyboard.press("Control+z");
  w = await work();
  check(w.data.offsetPattern[1] === 0.5 && (await store((m) => m.useStore.getState().past.length)) === docPast && (await store((m) => m.useStore.getState().doc.objects.length)) === 2, "Ctrl+Z qui annulla nel preset, non nel disegno");

  await button("Aggiungi una lunghezza").click();
  await panel.locator('[data-q-length="1"] input').fill("2");
  await page.keyboard.press("Enter");
  await panel.locator('[data-q-shift] input').fill("0");
  await page.keyboard.press("Enter");
  for (const v of ["35", "70"]) {
    await panel.locator('[data-q-edit="add"]').click();
    await panel.locator("[data-q-shift] input").fill(v);
    await page.keyboard.press("Enter");
  }
  await panel.locator('[data-q-edit="mirror"]').click();
  w = await work();
  check(JSON.stringify(w.data.lengthPattern) === "[4,2]" && w.data.offsetPattern.length > 3, `lunghezze e righe dai pulsanti (${JSON.stringify(w.data)})`);
  await shot("2-disegna");
  await page.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
  await shot("2-disegna-scuro");
  await page.evaluate(() => document.documentElement.setAttribute("data-theme", "light"));

  await tab("Prova").click();
  check(await button("Applica").isDisabled(), "Prova: niente di selezionato, niente da applicare");
  await store((m) => m.useStore.getState().set({ selection: ["tatami", "casuale"] }));
  await button("Applica").click();
  await page.waitForTimeout(800);
  const sewn = await store((m) => m.useStore.getState().doc.objects.map((o) => o.stitch));
  check(sewn.every((x) => JSON.stringify(x.lengthPattern) === "[4,2]" && !x.lengthRange && !x.offsetRange), "Applica: sugli oggetti scelti, «Casuale» spento");
  check((await store((m) => m.useStore.getState().past.length)) === docPast + 1, "un passo di Annulla nel disegno");
  await shot("3-prova");

  await tab("Salva").click();
  check(await panel.locator("[data-q-save]").isDisabled(), "Salva: senza nome non si salva");
  await panel.locator("input.input").first().fill("Onda mia");
  await page.keyboard.press("Enter");
  const family = panel.locator("[data-q-family]");
  check((await family.inputValue()) === "" && (await family.locator("option").count()) === 12, "Salva: nessuna famiglia, e le undici");
  await family.selectOption("elements");
  await shot("4-salva");
  await panel.locator("[data-q-save]").click();
  await page.waitForTimeout(300);
  w = await work();
  check(w.mine.includes("Onda mia") && w.message.kind === "info", "salvata");

  // l'elenco «Varietà» dell'oggetto, nel pannello di destra
  await store((m) => m.useStore.getState().set({ selection: ["tatami"] }));
  const list = page.locator("[data-q-variety]").first();
  await list.scrollIntoViewIfNeeded();
  check((await list.locator("[data-q-now]").innerText()) === "Onda mia" && (await list.locator("[data-q-create]").isVisible()), "nell'elenco dell'oggetto, riconosciuta, con «Crea varietà»");
  await shot("6-elenco-oggetto");
  await list.getByRole("button", { name: "Scegli…" }).click();
  const win = page.locator("[data-q-window], .dialog").last();
  await win.getByRole("button", { name: "Acqua, aria e fuoco" }).click();
  check(await win.getByText("Onda mia").first().isVisible(), "nella finestra, sotto la sua famiglia");
  await shot("7-finestra");
  await page.keyboard.press("Escape");

  await tab("Disegna").click();
  await button("Carving").click();
  await tab("Apri").click();
  check(await panel.getByRole("alertdialog").isVisible(), "modifiche non salvate: chiede");
  await shot("5-chiede");
  await button("Non salvare").click();
  await start();
  if (!(await panel.isVisible())) await open();
  await page.waitForTimeout(500);
  check(await button("Onda mia").isVisible(), "dopo un nuovo avvio la varietà c'è ancora");
  await button("Onda mia").click();
  const wide = await panel.evaluate((e) => [...e.querySelectorAll("*")].filter((x) => x.getBoundingClientRect().right > e.getBoundingClientRect().right + 1).length);
  check(wide === 0, "niente esce dal pannello");
  await tab("Apri").click();
  await button("Elimina “Onda mia”").click();
  await page.waitForTimeout(300);
  check((await work()).mine.length === 0, "eliminata");
  check(errors.length === 0, `nessun errore nella pagina ${errors.join(" | ")}`);
} catch (e) {
  check(false, String(e).slice(0, 600));
  await page.screenshot({ path: path.join(OUT, "errore.png") });
}
await browser.close();
await server.close();
console.log(failed ? `${failed} FAILED` : `tutto a posto; foto in ${OUT}`);
process.exit(failed ? 1 : 0);
