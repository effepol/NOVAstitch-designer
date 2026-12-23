// Modulo q: il Filati Creator, sull'interfaccia vera (Chromium, Playwright), col
// motore vero, come ui/src/nova/variety-creator/interfaccia.mjs.
//
// Uso (dalla radice del repository; prima: npm run wasm):
//   node ui/src/nova/thread-creator/interfaccia.mjs
// Le foto vanno in NOVA_Q_DIR, o in <tmp>/nova-q-filati.

import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(here, "../../../..");
const UI = path.join(REPO, "ui");
const OUT = process.env.NOVA_Q_DIR ? path.resolve(process.env.NOVA_Q_DIR) : path.join(tmpdir(), "nova-q-filati");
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
const page = await (await browser.newContext({ locale: "it-IT", viewport: { width: 1680, height: 1000 }, deviceScaleFactor: 2 })).newPage();
page.setDefaultTimeout(15000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("dialog", (d) => d.accept());
const start = async () => {
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForSelector(".menu-btn", { timeout: 60000 });
  await page.waitForTimeout(1500);
};
const shot = async (name) => {
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(OUT, `${name}.png`) });
};
const store = (fn, arg) => page.evaluate(`(async () => { const s = (await import("/src/store.ts")).useStore; return (${fn})(s, ${JSON.stringify(arg ?? null)}); })()`);
const work = () => page.evaluate(async () => {
  const { draft, step, past, mine } = (await import("/src/nova/thread-creator/session.ts")).threadSession.get();
  return { name: draft?.name, data: draft?.data, licence: draft?.license, step, past: past.length, mine: mine.map((p) => p.name) };
});
const panel = page.locator('.props[data-nova="q"]');
const button = (name) => panel.getByRole("button", { name, exact: true });
const tab = (name) => panel.getByRole("tab", { name, exact: true });
const open = async () => {
  await page.locator(".menu-btn", { hasText: "Strumenti" }).click();
  await page.getByText("Filati Creator", { exact: true }).first().click();
  await panel.waitFor();
};
const codes = async () => (await work()).data.threads.map((c) => c.code ?? "-").join();

try {
  await start();
  await store((s) => s.getState().commit((d) => ({ ...d, threads: [{ id: "a", name: "Rosso", color: "#d01c22", brand: "", code: "" }, { id: "b", name: "Nero", color: "#101010", brand: "", code: "" }] })));
  await open();
  check((await panel.locator("[data-q-copy] option").count()) > 70, "Strumenti › Filati Creator: le tabelle del programma da copiare");
  await shot("1-apri");
  const wide = () => panel.evaluate((e) => [...e.querySelectorAll("*")].filter((x) => !(x instanceof SVGElement) && x.tagName !== "OPTION" && x.tagName !== "OPTGROUP" && x.getBoundingClientRect().right > e.getBoundingClientRect().right + 1).map((x) => x.outerHTML.slice(0, 80)));
  check(!(await wide()).length, `Apri: niente esce dal pannello ${await wide()}`);

  // nuova, incollata da un foglio
  await button("Nuova tabella").click();
  await panel.locator("label", { hasText: /^Nome/ }).locator("input").first().fill("Cotone di casa");
  await panel.locator("label", { hasText: /^Marca/ }).locator("input").fill("Filati Esempio");
  await panel.locator("label", { hasText: /^Serie/ }).locator("input").fill("Cotone 40");
  await button("Incolla da un foglio…").click();
  await panel.locator("[data-q-paste] textarea").fill("Codice\tNome\tColore\n0010\tBianco\t#F4F4EE\n0147\tRosso\t#C4161C\n0147\tRosso scuro\t#9A1016\n\tEcru\t#ECE0C0\n0210\tBlu\t#1E3F8A\n0300\tVerde\tverde\n");
  check(/non.*leggibile|senza un colore leggibile: 7/.test(await panel.locator("[data-q-paste]").innerText()), "dice la riga che non si legge");
  await shot("2-incolla");
  await button("Aggiungi 5 colori").click();
  let w = await work();
  check((await codes()) === "0010,0147,0147,-,0210" && w.name === "Cotone di casa" && w.data.series === "Cotone 40", "cinque colori dal foglio di calcolo");

  // trascinare, tastiera, annulla
  const past = w.past;
  const grip = await panel.locator('[data-q-colour="4"] [data-q-grip]').boundingBox();
  await page.mouse.move(grip.x + 5, grip.y + 8);
  await page.mouse.down();
  await page.mouse.move(grip.x + 5, grip.y + 8 - 28 * 3, { steps: 6 });
  await page.mouse.up();
  check((await codes()) === "0010,0210,0147,0147,-" && (await work()).past === past + 1, `trascinato: un passo solo (${await codes()})`);
  await panel.locator("[data-q-colours]").focus();
  await page.keyboard.press("Alt+ArrowUp");
  check((await codes()) === "0210,0010,0147,0147,-", "Alt+freccia lo sposta");
  const docPast = await store((s) => s.getState().past.length);
  await page.keyboard.press("Control+z");
  await page.keyboard.press("Control+z");
  check((await codes()) === "0010,0147,0147,-,0210" && (await store((s) => s.getState().past.length)) === docPast, "Ctrl+Z annulla nella tabella, non nel disegno");

  // il colore scelto
  await panel.locator('[data-q-colour="1"]').click();
  check(/più volte: Rosso, Rosso scuro/.test(await panel.locator("[data-q-one]").innerText()), "il codice doppio si vede sul colore");
  await shot("3-colori");
  const one = panel.locator("[data-q-one]");
  await one.locator("input").last().fill("rosso");
  await page.keyboard.press("Enter");
  check(/Non è un colore/.test(await one.innerText()) && (await work()).data.threads[1].color === "#c4161c", "un colore scritto male: lo dice e non cambia");
  await one.locator("input").last().fill("#D01C22");
  await page.keyboard.press("Enter");
  check((await work()).data.threads[1].color === "#d01c22", "un colore scritto bene");
  await one.locator("input[type=color]").evaluate((e) => {
    for (const v of ["#aa0000", "#bb0000", "#cc0000"]) {
      e.value = v;
      e.dispatchEvent(new Event("input", { bubbles: true }));
    }
    e.dispatchEvent(new Event("change", { bubbles: true }));
  });
  w = await work();
  check(w.data.threads[1].color === "#cc0000", "dal selettore");
  await button("Annulla nel preset").click();
  check((await work()).data.threads[1].color === "#d01c22", "il selettore è un passo solo");
  await panel.locator("[data-q-sort]").selectOption("name");
  check((await work()).data.threads.map((c) => c.name).join() === "Bianco,Blu,Ecru,Rosso,Rosso scuro", "ordinati per nome");

  // prova
  await tab("Prova").click();
  check((await panel.locator("[data-q-thread]").count()) === 2, "i fili del disegno");
  await shot("4-prova");
  await panel.locator("[data-q-use]").click();
  const th = await store((s) => [s.getState().doc.threads[0], s.getState().past.length]);
  check(th[0].brand === "Cotone di casa" && th[0].code === "0147" && th[0].name === "Rosso" && th[1] === docPast + 1, "usa: nome, codice, colore e marca; un passo di Annulla");
  check(await panel.locator("[data-q-use]").isDisabled(), "già in uso: niente da fare");

  // salva
  await tab("Salva").click();
  check((await panel.locator('[data-q-finding="warning"]').count()) === 2, "due avvisi: codice doppio e colore senza codice");
  await shot("5-salva");
  await panel.locator('[data-q-finding="warning"] button').first().click();
  check((await work()).step === "make" && (await panel.locator('[aria-selected="true"][data-q-colour]').getAttribute("data-q-colour")) === "4", "l'avviso porta al suo colore");
  await tab("Salva").click();
  await panel.locator("[data-q-save]").click();
  await panel.getByText("salvato.").waitFor();
  // «Esporta .gpl…» è del programma installato: qui il testo che scrive
  const gpl = await page.evaluate(async () => (await import("/src/nova/thread-creator/model.ts")).gplOf((await import("/src/nova/thread-creator/session.ts")).threadSession.get().draft));
  const back = await page.evaluate(async (text) => (await import("/src/engine/client.ts")).engine.parsePalette(text), gpl);
  check(back.entries.map((e) => `${e.code}${e.name}`).join() === "0010Bianco,0210Blu,Ecru,0147Rosso,0147Rosso scuro", "il .gpl si rilegge uguale, nomi con due parole compresi");

  // aprire il .gpl; copia di una inclusa
  await tab("Apri").click();
  await panel.locator("[data-q-file]").setInputFiles({ name: "mia.gpl", mimeType: "text/plain", buffer: Buffer.from(gpl) });
  await page.waitForTimeout(400);
  check((await work()).data.threads.length === 5, "un file .gpl si apre");
  await tab("Apri").click();
  await panel.locator("[data-q-copy]").selectOption("pMadeira-Rayon");
  await page.waitForTimeout(800);
  w = await work();
  check(w.name === "" && w.data.threads.length > 300 && w.licence.spdx === "GPL-3.0-or-later", `copia di una tabella inclusa: ${w.data.threads.length} colori, il nome da scrivere, la licenza della prima`);
  check((await panel.locator("[data-q-colour]").count()) < 40, "si disegnano solo le righe in vista");
  await panel.locator("[data-q-colours]").focus();
  const t0 = Date.now();
  for (let i = 0; i < 20; i++) await page.keyboard.press("PageDown");
  console.log(`     20 pagine in ${Date.now() - t0} ms`);
  await page.keyboard.press("End");
  check(await panel.locator(`[data-q-colour="${w.data.threads.length - 1}"]`).isVisible(), "Fine: l'ultimo colore si vede");
  await tab("Salva").click();
  await panel.locator("label", { hasText: /^Nome/ }).locator("input").first().fill("Madeira Rayon");
  await page.keyboard.press("Enter");
  await panel.locator("summary", { hasText: "Descrizione" }).click().catch(() => {});
  check((await panel.locator("[data-q-save]").isDisabled()) && (await panel.locator('[data-q-finding="error"]').count()) === 1, "il nome di una inclusa: non si salva");
  check((await panel.locator("[data-q-credits]").count()) === 1, "autore e licenza della copia non si cambiano");
  await shot("6-copia");
  await page.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
  await tab("Colori").click();
  await shot("7-scuro");
  await page.evaluate(() => document.documentElement.setAttribute("data-theme", "light"));
  check(!(await wide()).length, `Colori: niente esce dal pannello ${await wide()}`);

  // nell'elenco delle tabelle, dopo un nuovo avvio
  await start();
  const seen = await page.evaluate(async () => {
    const m = await import("/src/lib/threads.ts");
    const id = (await m.loadChartIndex(), Object.keys(localStorage).map((k) => localStorage.getItem(k)).find((v) => v?.includes('"Cotone di casa"') && v.includes("threadChart")));
    return id ? (await m.loadChart(`preset/${JSON.parse(id).presets[0].id}`)).map((e) => `${e.brand}/${e.code}`).slice(0, 2).join() : "";
  });
  check(seen === "Cotone di casa/0010,Cotone di casa/0210", `salvata: dopo un nuovo avvio è fra le tabelle del programma (${seen})`);

  // dal pulsante in fondo all'elenco delle tabelle
  await page.locator(".swatch-add, [data-add-thread], .thread-bar button:has(svg.lucide-plus), .palette-bar button:has(svg.lucide-plus)").first().click();
  await page.locator(".chart-select").first().click();
  await page.locator(".chart-menu .chart-search input").fill("cotone di casa");
  check(await page.locator(".chart-menu .cm-name", { hasText: "Cotone di casa" }).isVisible(), "è nell'elenco delle tabelle");
  await shot("8-elenco");
  await page.locator(".chart-menu").getByRole("button", { name: "Crea o modifica una tabella…" }).click();
  await panel.waitFor();
  check((await panel.getByText("Le mie tabelle").count()) > 0, "e da lì si apre il Filati Creator");
  check((await page.locator(".thread-pop, .chart-menu").count()) === 0, "e i riquadri aperti si chiudono");
  check(errors.length === 0, `nessun errore nella pagina ${errors.join(" | ")}`);
} catch (e) {
  check(false, String(e).slice(0, 600));
  await page.screenshot({ path: path.join(OUT, "errore.png") });
}
await browser.close();
await server.close();
console.log(failed ? `${failed} FAILED` : `tutto a posto; foto in ${OUT}`);
process.exit(failed ? 1 : 0);
