// Modulo q: il Frame Creator sull'interfaccia vera (Chromium, Playwright),
// col motore vero in WebAssembly, come ui/src/nova/presets/interfaccia.mjs.
//
// Uso (dalla radice del repository; prima: npm run wasm):
//   node ui/src/nova/frame-creator/interfaccia.mjs
// Le foto vanno in NOVA_Q_DIR, o in <tmp>/nova-q-telai.

import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(here, "../../../..");
const UI = path.join(REPO, "ui");
const OUT = process.env.NOVA_Q_DIR ? path.resolve(process.env.NOVA_Q_DIR) : path.join(tmpdir(), "nova-q-telai");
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
  const { draft, step, past, mine, message } = (await import("/src/nova/frame-creator/session.ts")).hoopSession.get();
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
  await page.getByText("Frame Creator", { exact: true }).first().click();
  await panel.waitFor();
};
const doc = () => store((m) => { const s = m.useStore.getState(); return { hoop: s.doc.hoop, nova: s.doc.nova, past: s.past.length }; });
/** The number beside a label (in the group after a heading when a label is there twice). */
const size = async (label, v, nth = 0) => {
  const i = panel.locator("label", { hasText: label }).nth(nth).locator("input");
  await i.fill(String(v));
  await page.keyboard.press("Enter");
};
try {
  await start();
  await store((m) => {
    const thread = m.useStore.getState().doc.threads[0]?.id ?? "t1";
    const o = (id, x, y, w, h) => ({ id, name: id, thread, visible: true, locked: false, trimAfter: false, stopAfter: false, paths: [m.rectPath(x, y, w, h)], stitch: m.defaultStitch("fill") });
    m.useStore.getState().addObjects([o("Angolo", 1, 1, 18, 18), o("Centro", 40, 35, 40, 30), o("Fuori", 118, 45, 14, 20)]);
    m.useStore.setState({ past: [], future: [], selection: [] });
  });
  await open();
  check(await button("Nuovo telaio").isVisible(), "Strumenti › Frame Creator apre il pannello, il disegno resta aperto");
  await panel.locator("summary", { hasText: "Copia di un telaio" }).click();
  await panel.locator('input[type="search"]').fill("oval");
  await page.waitForTimeout(300);
  check((await panel.locator("details li").count()) === 2, "la ricerca fra i telai NOVAstitch");
  await shot("1-apri");
  await panel.locator('input[type="search"]').fill("");

  await button("Nuovo telaio").click();
  await size("Larghezza", 120);
  await size("Altezza", 100);
  await size("Raggio degli angoli", 22);
  await panel.locator("label", { hasText: "Indica la misura esterna" }).locator("button, input").first().click();
  let w = await work();
  check(w.data.width === 120 && w.data.cornerRadius === 22 && w.data.outer.width === 160 && w.past === 4, `le misure: ${JSON.stringify(w.data)}`);
  await shot("2-disegna");
  await page.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
  await shot("2-disegna-scuro");
  await page.evaluate(() => document.documentElement.setAttribute("data-theme", "light"));
  await panel.locator("[data-q-swap]").click();
  check((await work()).data.height === 120 && (await work()).data.outer.height === 160, "larghezza e altezza scambiate, anche fuori");
  const docPast = (await doc()).past;
  await panel.locator("[data-q-swap]").focus();
  await page.keyboard.press("Control+z");
  check((await work()).data.width === 120 && (await doc()).past === docPast, "Ctrl+Z annulla nel preset, non nel disegno");

  await tab("Prova").click();
  await panel.locator("[data-q-fit]").waitFor();
  const said = await panel.locator("[data-q-fit]").innerText();
  check(/Oggetti che escono: 2/.test(said) && /Angolo \(solo da un angolo\)/.test(said) && /Fuori/.test(said), `Prova: chi esce e da dove (${said.replace(/\n/g, " · ")})`);
  check((await doc()).hoop.width !== 120 && (await doc()).past === docPast, "il disegno non cambia");
  await shot("3-prova");
  await tab("Salva").click();
  check(await panel.locator("[data-q-save]").isDisabled(), "Salva: senza nome non si salva");
  await panel.locator("input.input").first().fill("Telaio stondato");
  await page.keyboard.press("Enter");
  await shot("4-salva");
  await panel.locator("[data-q-save]").click();
  await page.waitForTimeout(300);
  check((await work()).mine.includes("Telaio stondato"), "salvato");
  await tab("Prova").click();
  await panel.locator("[data-q-use]").click();
  await page.waitForTimeout(800);
  let d = await doc();
  check(d.hoop.name === "Telaio stondato" && d.hoop.cornerRadius === 22 && !!d.nova.hoopRef && d.past === docPast + 1, "Usa in questo disegno: un passo di Annulla");
  await tab("Apri").click();
  await shot("5-usato");
  const pickers = page.locator(".titlebar select").nth(1);
  check((await pickers.locator("option:checked").innerText()) === "Telaio stondato", "scelto nell'elenco dei telai");
  const issues = await page.evaluate(async () => {
    const m = await import("/src/store.ts");
    const { computeIssues } = await import("/src/lib/issues.ts");
    const s = m.useStore.getState();
    return computeIssues(s.doc, s.plan).filter((i) => i.id.startsWith("q.corner")).map((i) => i.objId);
  });
  check(issues.join() === "Angolo", `Problemi: fuori dagli angoli (${issues})`);
  // l'esportazione lo dice prima di scrivere il file, e non blocca
  await page.getByRole("button", { name: "Esporta", exact: true }).first().click();
  const line = page.locator(".xp-checks > *", { hasText: "Fuori dagli angoli del telaio" });
  await line.waitFor();
  check((await line.count()) === 1 && (await line.innerText()).includes("Angolo: "), `Esporta: l'avviso, una volta (${(await line.innerText()).replace(/\n/g, " · ")})`);
  const go = page.locator(".btn", { hasText: /^Esporta .*\.|^Esporta comunque/ }).last();
  check(await go.isEnabled(), `Esporta: si può esportare lo stesso (${await go.innerText()})`);
  await line.scrollIntoViewIfNeeded();
  await shot("6-esporta");
  await page.keyboard.press("Escape");
  await page.locator(".xp-checks").waitFor({ state: "detached" });
  await start();
  if (!(await panel.isVisible())) await open();
  await page.waitForTimeout(500);
  check(await button("Telaio stondato").isVisible(), "dopo un nuovo avvio il telaio c'è ancora");
  await pickers.selectOption({ label: "Telaio stondato" });
  d = await doc();
  check(d.hoop.cornerRadius === 22, "e si sceglie dalla barra");
  await button("Telaio stondato").click();
  const wide = await panel.evaluate((e) => [...e.querySelectorAll("*")].filter((x) => x.getBoundingClientRect().right > e.getBoundingClientRect().right + 1).length);
  check(wide === 0, "niente esce dal pannello");
  check(errors.length === 0, `nessun errore nella pagina ${errors.join(" | ")}`);
} catch (e) {
  check(false, String(e).slice(0, 600));
  await page.screenshot({ path: path.join(OUT, "errore.png") });
}
await browser.close();
await server.close();
console.log(failed ? `${failed} FAILED` : `tutto a posto; foto in ${OUT}`);
process.exit(failed ? 1 : 0);
