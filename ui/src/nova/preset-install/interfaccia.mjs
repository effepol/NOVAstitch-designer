// Modulo q: installare preset aprendo il file, sull'interfaccia vera (Chromium, Playwright),
// col motore vero in WebAssembly, come ui/src/nova/presets/interfaccia.mjs.
//
// Uso (dalla radice del repository; prima: npm run wasm):
//   node ui/src/nova/preset-install/interfaccia.mjs
// Le foto vanno in NOVA_Q_DIR, o in <tmp>/nova-q-installa.

import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(here, "../../../..");
const UI = path.join(REPO, "ui");
const OUT = process.env.NOVA_Q_DIR ? path.resolve(process.env.NOVA_Q_DIR) : path.join(tmpdir(), "nova-q-installa");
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
const shot = async (name) => {
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(OUT, `${name}.png`) });
};
/** File trascinati sulla finestra, come fa il sistema. */
const drop = (files) =>
  page.evaluate((files) => {
    const dt = new DataTransfer();
    for (const f of files) dt.items.add(new File([f.text], f.name));
    document.querySelector(".menu-btn").dispatchEvent(new DragEvent("drop", { dataTransfer: dt, bubbles: true, cancelable: true }));
  }, files);
const file = (name, presets, more = {}) => ({ name, text: JSON.stringify({ version: 1, content: "presets", name: `Preset: ${name}`, threads: [], objects: [], presets, nova: { schemaVersion: 1 }, ...more }) });
const id = (n) => `3f0c2a4e-0000-4000-8000-${String(n).padStart(12, "0")}`;
const hoop = (n, name, width, more = {}) => ({ type: "hoop", id: id(n), rev: 1, name, data: { name, width, height: 140 }, ...more });
const win = page.locator(".dialog", { hasText: "Installa preset" });
const row = (name) => win.locator("[data-q-row]", { hasText: name });
const go = win.locator("[data-q-install]");
const design = () => page.evaluate(async () => { const s = (await import("/src/store.ts")).useStore.getState(); return { past: s.past.length, hoop: s.doc.hoop.name, name: s.doc.name }; });
try {
  await start();
  const before = JSON.stringify(await design());
  const chart = { type: "threadChart", id: id(1), rev: 1, name: "Filati di prova", author: "Chi l'ha fatta", license: { text: "Solo uso interno" }, data: { brand: "Prova", threads: [{ name: "Rosso", color: "#c00000", code: "0012" }, { name: "Blu", color: "#0000c0", code: "0099" }] } };
  await drop([file("telaio.nsd", [hoop(2, "Telaio di casa", 210)])]);
  await go.waitFor();
  await shot("1-uno");
  await go.click();
  await win.waitFor({ state: "detached" });
  check(JSON.stringify(await design()) === before, "installato un telaio; il disegno aperto non cambia");
  await drop([
    file("filati.nsd", [chart]),
    file("telai.nsd", [hoop(2, "Telaio di casa", 220, { rev: 2 }), hoop(3, "telaio DI casa", 90), { ...hoop(4, "Rotto", -5) }, { ...hoop(5, "Paillettes", 5), type: "com.example.sequins" }], { license: { spdx: "CC0-1.0" } }),
    { name: "danneggiato.nsd", text: '{"content":"presets","presets":[' },
  ]);
  await go.waitFor();
  check((await win.locator("[data-q-row]").count()) === 5 && /danneggiato\.nsd/.test(await win.innerText()), "tre file, un elenco solo, il danneggiato è detto");
  await shot("2-elenco");
  await page.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
  await shot("2-elenco-scuro");
  await page.evaluate(() => document.documentElement.setAttribute("data-theme", "light"));
  const name = row("telaio DI casa").locator("input.input");
  await name.fill("");
  check(await go.isDisabled(), "senza nome non si installa");
  await name.fill("Telaio piccolo");
  check(await go.isEnabled(), "con un altro nome sì");
  const wide = await win.evaluate((e) => [...e.querySelectorAll("*")].filter((x) => x.getBoundingClientRect().right > e.getBoundingClientRect().right + 1).length);
  check(wide === 0, "niente esce dalla finestra");
  await go.click();
  await win.waitFor({ state: "detached" });
  const hoops = await page.locator(".titlebar select").nth(1).locator("option").allInnerTexts();
  check(hoops.includes("Telaio piccolo") && hoops.includes("Telaio di casa"), "i telai sono nell'elenco dei telai");
  await shot("3-installati");
  // la tabella nella scelta delle tabelle dei filati
  const list = () => page.evaluate(async () => { const m = await import("/src/lib/threads.ts"); return (await m.loadChart("preset/3f0c2a4e-0000-4000-8000-000000000001")).map((c) => `${c.name} ${c.code}`).join(); });
  check((await list()) === "Rosso 0012,Blu 0099", `la tabella di filati si legge (${await list()})`);
  await drop([file("filati.nsd", [chart])]);
  await win.waitFor();
  check(/già, identico/.test(await win.innerText()) && !(await go.count()), "aperto di nuovo: c'è già, niente da fare");
  await shot("4-gia-installato");
  await page.keyboard.press("Escape");
  await win.waitFor({ state: "detached" });
  await start();
  check((await list()) === "Rosso 0012,Blu 0099", "dopo un nuovo avvio c'è ancora");
  check(errors.length === 0, `nessun errore nella pagina ${errors.join(" | ")}`);
} catch (e) {
  check(false, String(e).slice(0, 600));
  await page.screenshot({ path: path.join(OUT, "errore.png") });
}
await browser.close();
await server.close();
console.log(failed ? `${failed} FAILED` : `tutto a posto; foto in ${OUT}`);
process.exit(failed ? 1 : 0);
