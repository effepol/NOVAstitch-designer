// Modulo q: la finestra delle varietà, sull'interfaccia vera (Chromium, Playwright),
// col motore vero in WebAssembly, come ui/src/nova/preset-install/interfaccia.mjs.
//
// Uso (dalla radice del repository; prima: npm run wasm):
//   node ui/src/nova/variety-window/interfaccia.mjs
// Le foto vanno in NOVA_Q_DIR, o in <tmp>/nova-q-varieta. NOVA_Q_PRESETS: un .nsd di
// preset da installare prima (per provarla con centinaia di varietà).

import { createRequire } from "node:module";
import { mkdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(here, "../../../..");
const UI = path.join(REPO, "ui");
const OUT = process.env.NOVA_Q_DIR ? path.resolve(process.env.NOVA_Q_DIR) : path.join(tmpdir(), "nova-q-varieta");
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
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--ignore-gpu-blocklist", "--enable-unsafe-swiftshader"] });
const page = await (await browser.newContext({ locale: "it-IT", viewport: { width: 1680, height: 1000 }, deviceScaleFactor: 2 })).newPage();
page.setDefaultTimeout(15000);
// della console solo quello che riguarda le varietà: nel browser altri moduli dicono che manca il disco
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && /variet/i.test(m.text()) && errors.push(m.text()));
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
/** Il disegno, i passi di Annulla, «non salvato»: quello che un'anteprima non deve toccare. */
const design = () => store((s) => { const x = s.getState(); return JSON.stringify([x.doc, x.past.length, x.future.length, x.saved]); });
/** I punti mostrati, come impronta. */
const stitches = () => store((s) => { const p = s.getState().plan; let h = 0; for (const v of p?.coords ?? []) h = (h * 31 + Math.round(v * 1000)) | 0; return `${p?.coords.length}:${h}`; });
const until = async (ok, ms = 15000) => {
  for (const end = Date.now() + ms; Date.now() < end; await page.waitForTimeout(40)) if (await ok()) return true;
  return false;
};
const panel = page.locator("[data-q-variety]").first();
const win = page.locator("[data-q-window]");
const tile = (key) => win.locator(`[data-q-tile="${key}"]`);
const now = () => panel.locator("[data-q-now]").innerText();
const open = async () => {
  await panel.getByRole("button", { name: "Scegli…" }).click();
  await win.waitFor();
};
const pictures = () => until(async () => (await win.locator("[data-q-tile]").evaluateAll((xs) => { const box = xs[0]?.closest("[data-q-tiles]").getBoundingClientRect(); return xs.filter((x) => { const r = x.getBoundingClientRect(); return r.top < box.bottom && r.bottom > box.top && x.querySelector("[data-q-picture=wait]"); }).length; })) === 0, 30000);
const select = (id) => store((s, id) => s.getState().set({ selection: [id] }), id);

try {
  await start();
  const many = process.env.NOVA_Q_PRESETS;
  if (many) {
    const text = readFileSync(many, "utf8");
    await page.evaluate((text) => {
      const dt = new DataTransfer();
      dt.items.add(new File([text], "varieta.nsd"));
      document.querySelector(".menu-btn").dispatchEvent(new DragEvent("drop", { dataTransfer: dt, bubbles: true, cancelable: true }));
    }, text);
    await page.locator("[data-q-install]").click({ timeout: 60000 });
    await page.locator("[data-q-install]").waitFor({ state: "detached", timeout: 60000 });
  }
  await page.evaluate(async () => {
    const m = await import("/src/store.ts");
    const g = await import("/src/lib/geometry.ts");
    const s = m.useStore.getState();
    const base = { visible: true, locked: false, trimAfter: false, stopAfter: false, thread: "t" };
    s.commit((d) => ({ ...d, threads: [{ id: "t", name: "Rosso", color: "#c0392b", brand: "", code: "" }] }));
    s.addObjects([
      { ...base, id: "tatami", name: "Riempimento", paths: [g.rectPath(6, 20, 38, 50)], stitch: { ...g.defaultStitch("fill"), method: "tatami", angle: 0 } },
      { ...base, id: "satin", name: "Colonna", paths: [{ closed: false, nodes: [{ p: [6, 84] }, { p: [44, 84] }] }], stitch: { ...g.defaultStitch("satin"), width: 7 } },
    ]);
    m.useStore.setState({ viewMode: "realistic" });
  });
  await select("tatami");
  await panel.scrollIntoViewIfNeeded();
  await page.waitForTimeout(1200);
  check((await now()) === "Normale", "il pannello dice la varietà in uso");
  const before = await design();
  const sewn = await stitches();

  await open();
  check(await pictures(), "i riquadri in vista hanno la loro immagine");
  await tile("mattoni").hover();
  check(await until(async () => (await stitches()) !== sewn), "passando sopra, l'oggetto mostra la varietà");
  await shot("1-finestra");
  check((await design()) === before, "l'anteprima non cambia disegno, Annulla e «non salvato»");
  await win.locator("h2").hover();
  check(await until(async () => (await stitches()) === sewn), "uscendo, l'oggetto torna com'era");
  await tile("zigzag").hover();
  await until(async () => (await stitches()) !== sewn);
  await page.keyboard.press("Escape");
  await win.waitFor({ state: "detached" });
  check((await stitches()) === sewn && (await design()) === before, "Esc: tutto com'era");
  check((await store((s) => s.getState().selection.join())) === "tatami", "Esc chiude la finestra e basta: l'oggetto resta scelto");

  await open();
  await tile("mattoni").locator("[data-q-star]").click();
  await tile("zigzag").locator("button").first().click();
  await win.waitFor({ state: "detached" });
  await page.waitForTimeout(500);
  check((await now()) === "Zig-zag" && (await store((s) => s.getState().past.length)) === JSON.parse(before)[1] + 1, "clic: applicata, un passo di Annulla");
  check((await panel.locator("[data-q-quick] button").evaluateAll((x) => x.map((b) => b.title).join())) === "Mattoni,Zig-zag", "nel pannello la preferita e l'ultima usata");
  await shot("2-pannello");
  await panel.locator("[data-q-quick] button").first().click();
  check((await now()) === "Mattoni", "con un clic dal pannello");
  await store((s) => { s.getState().undo(); s.getState().undo(); });
  await page.waitForTimeout(500);
  check((await now()) === "Normale" && (await stitches()) === sewn, "due Annulla: come prima");

  await open();
  const search = win.getByRole("searchbox");
  await search.fill("ZÌG");
  check((await win.locator("[data-q-tile]").count()) >= 1 && (await tile("zigzag").isVisible()), "la ricerca non guarda maiuscole e accenti");
  await search.fill("brick");
  check(await tile("mattoni").isVisible(), "e trova anche il nome inglese");
  await search.fill("zzzz");
  check(/Nessuna varietà/.test(await win.innerText()), "nessun risultato: lo dice");
  const shown = () => win.locator("[data-q-tile]").count();
  await search.fill("");
  await win.locator("[data-q-shelf=animal]").click();
  const animals = await shown();
  await search.fill("squame");
  check((await shown()) === 1 && (await win.locator("[data-q-shelf=animal]").getAttribute("aria-pressed")) === "true", "cercando si resta nella famiglia scelta");
  await search.fill("mattoni");
  check((await shown()) === 0 && /Animali e pelli.*Tutte/.test(await win.innerText()), "se lì non c'è, dice dove si sta cercando");
  await win.locator("[data-q-shelf=all]").click();
  check(await tile("mattoni").isVisible(), "con «Tutte» la trova");
  await search.fill("animali");
  check(animals > 1 && (await shown()) === animals && !/n\.variety/.test(await win.innerText()), `la ricerca trova la famiglia (${animals}), ogni voce col suo nome`);
  await shot("2b-animali");
  await search.fill("vette");
  const height = () => win.evaluate((e) => e.querySelector("[data-q-tiles]").getBoundingClientRect().height);
  const tall = await height();
  await tile("vette").hover();
  check(/Non su tessuti delicati.*25 mm/.test(await win.locator("[data-q-foot]").innerText()) && (await tile("vette").locator("[data-q-warned]").isVisible()) && (await height()) === tall, "l'avviso si legge passando sopra, e la finestra non si muove");
  await shot("2c-avviso");
  await win.locator("[data-q-catalogue]").click();
  check(await until(async () => /Il catalogo delle varietà non si apre/.test(await page.locator("body").innerText()), 3000), "«Catalogo (PDF)»: qui, senza il file, lo dice");
  await search.fill("multicolonna");
  check((await shown()) === 0, "Multicolonna non è più offerta");
  await search.fill("");
  await win.locator("[data-q-shelf=starred]").click();
  check((await win.locator("[data-q-tile]").count()) === 1, "fra le preferite c'è la preferita");
  await win.locator("[data-q-shelf=all]").click();
  // tastiera
  const at = await store((s) => JSON.stringify(s.getState().doc.objects));
  await search.focus();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowRight");
  check(await until(async () => (await stitches()) !== sewn), "con le frecce si prova come col mouse");
  check((await store((s) => JSON.stringify(s.getState().doc.objects))) === at, "le frecce non spostano l'oggetto");
  await page.keyboard.press("Enter");
  await win.waitFor({ state: "detached" });
  check((await now()) !== "Normale", `Invio applica (${await now()})`);

  await select("satin");
  await panel.scrollIntoViewIfNeeded();
  await open();
  await pictures();
  check((await tile("mattoni").count()) === 0 && (await tile("lungo-corto-satin").isVisible()), "per una colonna solo le varietà del satin");
  await tile("lungo-corto-satin").hover();
  await page.waitForTimeout(800);
  await shot("3-satin");
  const wide = await win.evaluate((e) => [...e.querySelectorAll("*")].filter((x) => x.getBoundingClientRect().right > e.getBoundingClientRect().right + 1).length);
  check(wide === 0, "niente esce dalla finestra");
  const side = await win.evaluate((e) => e.getBoundingClientRect().right <= document.querySelector(".side-panel.inspector").getBoundingClientRect().left && e.getBoundingClientRect().left >= 0);
  check(side, "sta accanto al pannello, senza coprirlo");
  await page.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
  await shot("4-scuro");
  await page.evaluate(() => document.documentElement.setAttribute("data-theme", "light"));
  await page.keyboard.press("Escape");

  // dopo un nuovo avvio: preferite e immagini ci sono ancora
  await start();
  const had = await page.evaluate(() => new Promise((ok) => { const r = indexedDB.open("nova-variety-pictures", 1); r.onsuccess = () => { const c = r.result.transaction("pictures").objectStore("pictures").count(); c.onsuccess = () => ok(c.result); }; }));
  check(had > 5 && /mattoni/.test(await page.evaluate(() => localStorage.getItem("nova.varieties"))), `salvate su questo computer: le preferite e ${had} immagini`);
  // un disegno grande: quanto aspetta chi passa sopra
  await store((s) => {
    const x = s.getState();
    const o = x.doc.objects.find((o) => o.id === "tatami");
    x.addObjects(Array.from({ length: 24 }, (_, i) => ({ ...structuredClone(o), id: `g${i}`, name: `g${i}` })));
    s.setState({ viewMode: "realistic" });
  });
  await page.waitForTimeout(3000);
  await select("tatami");
  await panel.scrollIntoViewIfNeeded();
  await open();
  const big = await stitches();
  const from = Date.now();
  await tile("riso").hover();
  check(await until(async () => (await stitches()) !== big), `disegno grande (${Math.round(Number(big.split(":")[0]) / 2)} punti): anteprima in ${Date.now() - from} ms`);
  await page.keyboard.press("Escape");
  await win.waitFor({ state: "detached" });
  check((await stitches()) === big, "e torna com'era");
  if (many) {
    await select("tatami");
    await panel.scrollIntoViewIfNeeded();
    let t0 = Date.now();
    await open();
    const n = await win.locator("[data-q-tile]").count();
    const opened = Date.now() - t0;
    await pictures();
    console.log(`     ${n} varietà: aperta in ${opened} ms, immagini in vista in ${Date.now() - t0} ms`);
    await win.locator("[data-q-tiles]").evaluate((e) => (e.scrollTop = 2400));
    await page.waitForTimeout(200);
    t0 = Date.now();
    check(await pictures(), `scorrendo, le nuove arrivano (${Date.now() - t0} ms)`);
    await shot("5-molte");
  }
  check(errors.length === 0, `nessun errore nella pagina ${errors.join(" | ")}`);
} catch (e) {
  check(false, String(e).slice(0, 600));
  await page.screenshot({ path: path.join(OUT, "errore.png") });
}
await browser.close();
await server.close();
console.log(failed ? `${failed} FAILED` : `tutto a posto; foto in ${OUT}`);
process.exit(failed ? 1 : 0);
