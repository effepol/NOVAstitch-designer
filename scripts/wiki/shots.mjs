// NOVAstitch Designer, modulo w: le schermate della wiki e del manuale.
// Sul modello di docs/tools/screenshots.mjs (che non cambia): l'interfaccia di
// sviluppo in Chromium con Playwright, una schermata per voce di SHOTS, in
// italiano e in inglese, salvata come docs/wiki/images/<nome>.<it|en>.png; le voci
// del README (dir: "readme") in docs/readme/<nome>.<it|en>.png.
//
//   npm ci && npm --prefix ui ci && npm run wasm     # una volta
//   npx playwright install chromium                  # una volta
//   npm --prefix ui run dev                          # l'interfaccia su http://localhost:1420
//   node scripts/wiki/shots.mjs                      # tutte le schermate
//   node scripts/wiki/shots.mjs 01-02-area           # solo quelle il cui nome comincia così
//
// Ogni schermata parte da un profilo nuovo del browser: la tela vuota (rev 2051; dove serve, demoDesign),
// le impostazioni predefinite, tema chiaro, la lingua dal browser (it-IT, en-US).
// Quando l'interfaccia cambia si rifanno tutte con lo stesso comando.

import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const OUT = join(ROOT, "docs", "wiki", "images");
const README_OUT = join(ROOT, "docs", "readme");
const URL = process.env.URL || "http://localhost:1420";
const W = 1920, H = 1080;
const LANGS = { it: "it-IT", en: "en-US" };
const LETTERGAP_FONT = process.env.LETTERGAP_FONT || "0d9e960f-44eb-4d99-acaf-3de30c8077d9"; // B99: Lastra, un font in cui la distanza del font fra le lettere non è uguale

mkdirSync(OUT, { recursive: true });
mkdirSync(README_OUT, { recursive: true });

// ---------------------------------------------------------------- aiuti

/** `body` nella pagina con s = stato dello store, useStore, a = argomenti. */
const run = (p, body, ...a) =>
  p.evaluate(
    async ([body, a]) => {
      const { useStore } = await import("/src/store.ts");
      return new Function("s", "useStore", "a", body)(useStore.getState(), useStore, a);
    },
    [body, a],
  );
const wait = (p, ms) => p.waitForTimeout(ms);
async function waitPlan(p) {
  for (let i = 0; i < 80; i++) {
    if (!(await run(p, "return s.planning || !s.plan"))) return;
    await wait(p, 250);
  }
}
const emptyDesign = (p) => p.evaluate(async () => {
  const m = await import("/src/store.ts");
  m.useStore.getState().setDoc(m.emptyDoc());
});
/** Apre il menu numero `i` della barra dei menu (0 = File). */
const openMenu = async (p, i) => {
  await p.locator(".menubar .menu-btn").nth(i).click();
  await wait(p, 300);
};
/** Un'immagine da ricalcare: l'icona del programma (ui/public/icon.png). */
async function addPicture(p) {
  await p.evaluate(async () => {
    const bytes = new Uint8Array(await (await fetch("/icon.png")).arrayBuffer());
    const { addReference } = await import("/src/lib/references.ts");
    await addReference("logo.png", bytes);
  });
  await wait(p, 600);
}

/**
 * Numeri rossi sopra l'interfaccia, per le didascalie della pagina:
 * [numero, selettore CSS o [x, y], posizione rispetto all'elemento: "tl" in alto a sinistra,
 * "c" al centro, "l" a sinistra fuori, "r" a destra dentro, "b" in basso al centro, "in" dentro l'angolo,
 * "tr" in alto a destra; poi uno spostamento dx, dy facoltativo in px].
 */
async function badges(p, list) {
  await p.evaluate((list) => {
    for (const [n, where, at = "tl", dx = 0, dy = 0] of list) {
      let x, y;
      if (Array.isArray(where)) [x, y] = where;
      else {
        const el = document.querySelector(where);
        if (!el) throw new Error(`badge ${n}: ${where} non c'è`);
        const r = el.getBoundingClientRect();
        const pos = {
          tl: [r.left + 4, r.top + 4],
          c: [r.left + r.width / 2, r.top + r.height / 2],
          l: [r.left - 28, r.top + r.height / 2],
          r: [r.right - 30, r.top + r.height / 2],
          b: [r.left + r.width / 2, r.bottom - 30],
          in: [r.left + 50, r.top + 50],
          tr: [r.right - 70, r.top + 18],
        }[at];
        if (!pos) throw new Error(`badge ${n}: posizione ${at}?`);
        [x, y] = [pos[0] + dx, pos[1] + dy];
      }
      const b = document.createElement("div");
      b.textContent = String(n);
      b.setAttribute("data-wiki-badge", "");
      Object.assign(b.style, {
        position: "fixed", left: `${x - 24}px`, top: `${y - 24}px`, width: "48px", height: "48px", borderRadius: "24px",
        background: "#CC1219", color: "#fff", font: "bold 30px/48px Courier, monospace", textAlign: "center",
        boxShadow: "0 0 0 3px #fff", zIndex: 99999, pointerEvents: "none",
      });
      document.body.appendChild(b);
    }
  }, list);
}

/** Il rettangolo (px) che contiene tutti i selettori, con un margine. */
async function clipOf(p, sels, pad = 8) {
  const r = await p.evaluate((sels) => {
    const rs = sels.flatMap((s) => [...document.querySelectorAll(s)].map((e) => e.getBoundingClientRect())).filter((r) => r.width && r.height);
    if (!rs.length) return null;
    return { x: Math.min(...rs.map((r) => r.left)), y: Math.min(...rs.map((r) => r.top)), x2: Math.max(...rs.map((r) => r.right)), y2: Math.max(...rs.map((r) => r.bottom)) };
  }, sels);
  if (!r) throw new Error(`niente da ritagliare: ${sels.join(", ")}`);
  const x = Math.max(0, r.x - pad), y = Math.max(0, r.y - pad);
  return { x, y, width: Math.min(W, r.x2 + pad) - x, height: Math.min(H, r.y2 + pad) - y };
}


// ---------------------------------------------------------------- il Creatore di font (7.3, ramo del modulo k)

/** Apre il pannello del Creatore di font. */
const openFontCreator = (p) => p.evaluate(async () => (await import("/src/nova/core/openPanels.ts")).openPanel("k.fontCreator"));
/** Il pannello del Creatore di font, fin dove si vede (il suo contenitore che scorre). */
async function fontPanelClip(p, pad = 0) {
  const r = await p.evaluate(() => {
    const el = document.querySelector('[data-nova-anchor="k.panel"]');
    if (!el) return null;
    let box = el.getBoundingClientRect();
    for (let a = el.parentElement; a; a = a.parentElement) {
      const o = getComputedStyle(a).overflowY;
      if (o === "auto" || o === "scroll" || o === "hidden") {
        const b = a.getBoundingClientRect();
        box = { left: Math.max(box.left, b.left), top: Math.max(box.top, b.top), right: Math.min(box.right, b.right), bottom: Math.min(box.bottom, b.bottom) };
        break;
      }
    }
    return { x: box.left, y: box.top, x2: box.right, y2: box.bottom };
  });
  if (!r) throw new Error("il pannello del Creatore di font non c'è");
  return { x: Math.max(0, r.x - pad), y: Math.max(0, r.y - pad), width: Math.min(W, r.x2 + pad) - Math.max(0, r.x - pad), height: Math.min(H, r.y2 + pad) - Math.max(0, r.y - pad) };
}
/**
 * Un font di prova, «Bastoni», fatto come nelle prove del modulo k (fontkit.satin: colonne satin
 * diritte, mm, linea di base a y = 0, in su negativo, maiuscole alte 15 mm): A H I L T V fatte,
 * E e N in corso. Si apre nel Creatore di font alla tappa `tappa`.
 */
async function demoFont(p, tappa) {
  await p.evaluate(async (tappa) => {
    const { defaultStitch } = await import("/src/lib/geometry.ts");
    const { newFont } = await import("/src/nova/font-creator/model.ts");
    const S = await import("/src/nova/font-creator/session.ts");
    const sat = (id, x0, y0, x1, y1, w) => {
      const l = Math.hypot(x1 - x0, y1 - y0) || 1;
      const nx = (-(y1 - y0) / l) * (w / 2), ny = ((x1 - x0) / l) * (w / 2);
      return { id, name: id, thread: "k1", visible: true, locked: false, trimAfter: false, stopAfter: false, stitch: defaultStitch("satin"),
        paths: [{ closed: false, nodes: [{ p: [x0 + nx, y0 + ny] }, { p: [x1 + nx, y1 + ny] }] }, { closed: false, nodes: [{ p: [x0 - nx, y0 - ny] }, { p: [x1 - nx, y1 - ny] }] }] };
    };
    const G = {
      A: [sat("a1", 0.6, 0, 5, -15, 1.4), sat("a2", 5, -15, 9.4, 0, 2.4), sat("a3", 2.6, -5, 7.4, -5, 1.2)],
      H: [sat("h1", 1.1, 0, 1.1, -15, 2.2), sat("h2", 8.9, 0, 8.9, -15, 2.2), sat("h3", 2.2, -7.5, 7.8, -7.5, 1.4)],
      I: [sat("i1", 1.1, 0, 1.1, -15, 2.2)],
      L: [sat("l1", 1.1, -15, 1.1, 0, 2.2), sat("l2", 1.1, -0.7, 8, -0.7, 1.4)],
      T: [sat("t1", 0, -14.3, 10, -14.3, 1.4), sat("t2", 5, -13.6, 5, 0, 2.2)],
      V: [sat("v1", 0.6, -15, 5, 0, 2.4), sat("v2", 5, 0, 9.4, -15, 1.4)],
      E: [sat("e1", 1.1, 0, 1.1, -15, 2.2), sat("e2", 1.1, -14.3, 8, -14.3, 1.4), sat("e3", 1.1, -7.5, 7, -7.5, 1.4)],
      N: [sat("n1", 1, 0, 1, -15, 1.4), sat("n2", 1, -15, 9, 0, 2.4)],
    };
    const f = newFont();
    f.info = { ...f.info, name: "Bastoni", font_license: "SIL Open Font License v1.1", description: "Lettere a bastone, colonne satin" };
    for (const [ch, objects] of Object.entries(G)) f.glyphs[ch] = { ...(f.glyphs[ch] ?? {}), reference: [], margins: null, rtlObjects: [], edited: [], objects, status: "EN".includes(ch) ? "doing" : "done" };
    S.startFont(f);
    S.goTappa(tappa);
  }, tappa);
  await wait(p, 500);
}

// ---------------------------------------------------------------- la tela in millimetri (README)

/** Un punto del disegno (mm) sulla finestra (px). */
const px = (p, mx, my) =>
  run(p, `const r = document.querySelector(".canvas-wrap canvas:last-of-type").getBoundingClientRect(); return [r.left + s.view.ox + a[0][0] * s.view.scale, r.top + s.view.oy + a[0][1] * s.view.scale]`, [mx, my]);
async function clickAt(p, mx, my, opts = {}) {
  const [x, y] = await px(p, mx, my);
  await p.mouse.click(x, y, opts);
  await wait(p, 150);
}
async function dragAt(p, [ax, ay], [bx, by], button = "left") {
  const [x0, y0] = await px(p, ax, ay);
  const [x1, y1] = await px(p, bx, by);
  await p.mouse.move(x0, y0);
  await p.mouse.down({ button });
  await p.mouse.move(x1, y1, { steps: 12 });
  await p.mouse.up({ button });
  await wait(p, 200);
}
async function press(p, key, n = 1) {
  for (let i = 0; i < n; i++) await p.keyboard.press(key);
  await wait(p, 150);
}
/** Vista (1 vettori, 2 punti, 3 realistica) e zoom sul disegno, senza selezione. */
async function look(p, mode, sel = false) {
  if (!sel) await run(p, `s.select([]); s.setTool("select")`);
  await run(p, `s.setViewMode(a[0])`, mode);
  await p.evaluate(async () => (await import("/src/lib/actions.ts")).fit("design"));
  await wait(p, 600);
}
const canvasClip = (p) => clipOf(p, [".canvas-wrap"], 0);
/** La «k» delle prove del modulo m (satin-tools/fixtures.ts), alta 70 mm, come riempimento selezionato. */
async function letterK(p) {
  await p.evaluate(async () => {
    const { K_OUT, shape } = await import("/src/nova/satin-tools/fixtures.ts");
    const m = await import("/src/store.ts");
    const s = m.useStore.getState();
    s.setDoc(m.emptyDoc());
    const o = shape("k", [K_OUT.map(([x, y]) => [32 + 5 * x, 85 - 5 * y])]);
    const th = m.useStore.getState().ensureThread("#1f4fa0", "Blu");
    m.useStore.getState().addObjects([{ ...o, name: "k", thread: th }]);
  });
  await wait(p, 500);
  await run(p, `s.setTool("select"); s.select([s.doc.objects[0].id])`);
  await wait(p, 300);
}
/** Da un punto della «k» (mm, y in su) alla tela. */
const kp = ([x, y]) => [32 + 5 * x, 85 - 5 * y];
/** La «k» divisa (applySplit, come il comando m.split.apply): i tagli di K_CUTS, una direzione
 *  per pezzo, S in cima all'asta ed E in fondo alla gamba. */
async function splitK(p) {
  await letterK(p);
  await p.evaluate(async ([, dirs, start, end]) => {
    const { applySplit } = await import("/src/nova/satin-tools/split.ts");
    const { K_CUTS } = await import("/src/nova/satin-tools/fixtures.ts");
    const m = await import("/src/store.ts");
    const s = m.useStore.getState();
    const k = (q) => [32 + 5 * q[0], 85 - 5 * q[1]];
    s.setDoc(applySplit(s.doc, { id: s.doc.objects[0].id, cuts: K_CUTS.map((l) => l.map(k)), directions: dirs, start, end }));
  }, [
    null,
    [[[-0.3, 10], [2.3, 10]], [[3.1, 8.15], [3.9, 7.35]], [[5.6, 3.7], [7.4, 4.3]]].map((l) => l.map(kp)),
    kp([1, 14]),
    kp([7.75, 0]),
  ]);
}

// ---------------------------------------------------------------- 5.3 (B96.2): la serie sulla «k»

/** La tela intorno alla «k» (32–77 × 15–85 mm), con un margine. */
async function kClip(p, m = 7) {
  const [x0, y0] = await px(p, 32 - m, 15 - m);
  const [x1, y1] = await px(p, 77 + m, 85 + m);
  return { x: Math.round(x0), y: Math.round(y0), width: Math.round(x1 - x0), height: Math.round(y1 - y0) };
}
/** I due tagli della «k» (K_CUTS), col tasto sinistro. */
async function kCuts(p) {
  await dragAt(p, kp([2, 5]), kp([2, 7.5]));
  await dragAt(p, kp([4, 7]), kp([6, 9]));
}
/** Le tre linee di direzione, una per pezzo, col tasto destro. */
async function kDirections(p) {
  await dragAt(p, kp([-0.3, 10]), kp([2.3, 10]), "right");
  await dragAt(p, kp([3.1, 8.15]), kp([3.9, 7.35]), "right");
  await dragAt(p, kp([5.6, 3.7]), kp([7.4, 4.3]), "right");
}
/** La «k» fatta con lo strumento, come la fa chi la disegna: tagli, direzioni, Invio; poi l'inizio e la fine. */
async function kMade(p) {
  await letterK(p);
  await zoomK(p);
  await press(p, "k");
  await kCuts(p);
  await kDirections(p);
  await press(p, "Enter");
  await waitPlan(p);
  await wait(p, 4000);
  // l'inizio in cima all'asta e la fine in fondo alla gamba, come li mette chi li trascina (m.split.setEnds, il comando
  // del trascinamento): il gruppo si rifà, poi il programma cerca il percorso migliore
  await p.evaluate(async ([a, b]) => {
    const { runCommand } = await import("/src/nova/core/commands.ts");
    const m = await import("/src/store.ts");
    runCommand("m.split.setEnds", { group: m.useStore.getState().doc.nova.splitGroups[0].id, start: a, end: b });
  }, [kp([1, 14]), kp([7.75, 0])]);
  await waitPlan(p);
  await wait(p, 5000);
}
/** La «k» grande sulla tela. */
const zoomK = (p) => run(p, `const r = document.querySelector(".canvas-wrap canvas:last-of-type").getBoundingClientRect(); const sc = (r.height - 80) / 84; useStore.setState({ view: { ...s.view, scale: sc, ox: r.width / 2 - 54.5 * sc, oy: 40 - 8 * sc } })`).then(() => wait(p, 300));

// ---------------------------------------------------------------- la 1.0 (build 0.7.0-ottimizza.3): niente disegno d'esempio

/** Un disegno di prova al posto di quello d'esempio (tolto con la rev 2051): un riquadro e un tondo
 *  a riempimento, una colonna satin; i nomi nella lingua della schermata. */
async function demoDesign(p, lang) {
  await p.evaluate(async (lang) => {
    const { shape } = await import("/src/nova/satin-tools/fixtures.ts");
    const { defaultStitch } = await import("/src/lib/geometry.ts");
    const m = await import("/src/store.ts");
    m.useStore.getState().setDoc(m.emptyDoc());
    const S = () => m.useStore.getState();
    const blu = S().ensureThread("#1f4fa0", lang === "it" ? "Blu" : "Blue");
    const rosso = S().ensureThread("#c8102e", lang === "it" ? "Rosso" : "Red");
    const giallo = S().ensureThread("#e0a100", lang === "it" ? "Giallo" : "Yellow");
    const tondo = Array.from({ length: 36 }, (_, i) => [70 + 14 * Math.cos((i * Math.PI) / 18), 66 + 14 * Math.sin((i * Math.PI) / 18)]);
    const sat = { ...shape("s", [[[0, 0], [1, 0], [1, 1]]]), stitch: defaultStitch("satin"),
      paths: [{ closed: false, nodes: [{ p: [16, 56] }, { p: [44, 84] }] }, { closed: false, nodes: [{ p: [22, 52] }, { p: [50, 80] }] }] };
    S().addObjects([
      { ...shape("r", [[[18, 16], [82, 16], [82, 44], [18, 44]]]), name: lang === "it" ? "Riquadro" : "Panel", thread: blu },
      { ...shape("t", [tondo]), name: lang === "it" ? "Tondo" : "Circle", thread: rosso },
      { ...sat, id: "s", name: lang === "it" ? "Colonna" : "Column", thread: giallo },
    ]);
  }, lang);
  await wait(p, 600);
  await waitPlan(p);
}

/** La scritta GRAND / HOTEL (font da ricamo predefinito), vista punti, a tutta tela. */
async function grandHotel(p) {
  await emptyDesign(p);
  await press(p, "t");
  await clickAt(p, 30, 50);
  await wait(p, 500);
  await p.keyboard.press("Control+a");
  await p.keyboard.type("GRAND");
  await p.keyboard.press("Enter");
  await p.keyboard.type("HOTEL");
  await p.keyboard.press("Escape");
  await wait(p, 1500);
  await waitPlan(p);
  await look(p, "stitch");
}

/** B86: la bandiera nuova (contenuti, w/wiki-1.0/ottimizza-esempi/esempi-installatore/flag.nsd): il file non è
 *  nel repository; il percorso si dà con FLAG_NSD. Si apre come un file trascinato sulla finestra. */
async function openFlag(p) {
  const path = process.env.FLAG_NSD;
  if (!path || !existsSync(path)) throw new Error(`manca la bandiera .nsd: indica il file con FLAG_NSD=… (${path || "non dato"})`);
  const b64 = readFileSync(path).toString("base64");
  await p.evaluate(async (b64) => {
    const bin = atob(b64), bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const { openDroppedFile } = await import("/src/lib/actions.ts");
    await openDroppedFile(new File([bytes], "flag.nsd"));
  }, b64);
  await waitPlan(p);
  await run(p, `s.select([])`);
  await zoomHoop(p);
}

/** Preferenze ▸ Assistito: la scheda c'è solo nell'app desktop (assistente/install.ts, isTauri); qui la si monta
 *  con un lato finto come nei test del modulo p (settings.test.ts): interruttore spento, cartella non ancora fatta,
 *  nessuna chiave salvata. Niente chat (rev 2056). */
async function assistedTab(p) {
  await p.evaluate(async () => {
    const { installSettings } = await import("/src/nova/assistente/install.ts");
    installSettings({
      switchSide: { save: async () => {}, open: async () => {}, close: async () => {} },
      folder: { ensureDir: async () => {}, exists: async () => false, write: async () => {} },
      cliPath: async () => null,
      copy: async () => {},
      chat: { load: async () => undefined, save: async () => {}, keyHas: async () => false, keySet: async () => {}, keyForget: async () => {},
        models: async () => { throw { code: "no_key" }; }, tryIt: async () => { throw { code: "no_key" }; } },
    });
  });
  await run(p, `s.openSettings("p.assistito")`);
  await wait(p, 800);
}
const optimiseButton = (p) => p.locator("button", { hasText: /^\s*(Ottimizza|Optimise)\s*$/ }).last();
const dialogClip = (p) => clipOf(p, [".dialog"], 12);
/** Ottimizza dalla barra: conferma, e aspetta la fine del calcolo. */
async function optimise(p) {
  await optimiseButton(p).click();
  await wait(p, 500);
  await p.locator(".dialog .btn.primary").first().click();
  for (let i = 0; i < 960; i++) {
    await wait(p, 250);
    if (!(await p.locator('[data-nova-anchor="core.progress.stop"]').count())) break;
  }
  await wait(p, 300);
}

// ---------------------------------------------------------------- rev 2356: guide, angoli, riga fissa

const canvasRect = (p) => p.evaluate(() => { const r = document.querySelector(".canvas-wrap canvas:last-of-type").getBoundingClientRect(); return { left: r.left, top: r.top }; });
/** Il telaio a tutta tela. */
const zoomHoop = async (p) => { await p.evaluate(async () => (await import("/src/lib/actions.ts")).fit("hoop")); await wait(p, 400); };
/** Guide nel disegno, come le lascia il trascinamento (nova.guides): [asse, mm]. */
const guides = (p, list) => p.evaluate(async (list) => {
  const { addGuide } = await import("/src/nova/satin-tools/guide.ts");
  const m = await import("/src/store.ts");
  for (const [axis, at] of list) m.useStore.getState().commit((d) => addGuide(d, { axis, at }));
}, list);
/** Un cerchio a riempimento di raggio r con il centro in (x, y). */
const circleAt = (p, lang, x, y, r, color) => p.evaluate(async ([lang, x, y, r, color]) => {
  const { shape } = await import("/src/nova/satin-tools/fixtures.ts");
  const m = await import("/src/store.ts");
  const th = m.useStore.getState().ensureThread(color, lang === "it" ? "Colore" : "Colour");
  const ring = Array.from({ length: 48 }, (_, i) => [x + r * Math.cos((i * Math.PI) / 24), y + r * Math.sin((i * Math.PI) / 24)]);
  m.useStore.getState().addObjects([{ ...shape("c" + x, [ring]), name: lang === "it" ? "Cerchio" : "Circle", thread: th }]);
}, [lang, x, y, r, color]);
/** Una colonna satin di una linea sola per i punti `pts`, larga `w` mm, selezionata, a tutta tela. */
async function satinW(p, lang, pts, w) {
  await p.evaluate(async ([lang, pts, w]) => {
    const { shape } = await import("/src/nova/satin-tools/fixtures.ts");
    const { defaultStitch } = await import("/src/lib/geometry.ts");
    const m = await import("/src/store.ts");
    m.useStore.getState().setDoc(m.emptyDoc());
    const th = m.useStore.getState().ensureThread("#1f4fa0", lang === "it" ? "Blu" : "Blue");
    m.useStore.getState().addObjects([{ ...shape("w", [[[0, 0], [1, 0], [1, 1]]]), id: "w", name: "W", thread: th, stitch: { ...defaultStitch("satin"), width: w }, paths: [{ closed: false, nodes: pts.map((q) => ({ p: q })) }] }]);
  }, [lang, pts, w]);
  await wait(p, 400);
  await waitPlan(p);
  await p.evaluate(async () => {
    (await import("/src/lib/actions.ts")).fit("hoop");
  });
  await run(p, `s.setTool("select"); s.select([s.doc.objects[0].id])`);
  await wait(p, 400);
}
/** Un SVG semplice disegnato in un programma di grafica (niente parametri di ricamo): sole, foglia, stelo. */
const FLOWER_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="80mm" height="80mm" viewBox="0 0 80 80">
  <circle id="sole" cx="58" cy="20" r="10" fill="#f2b400"/>
  <path id="foglia" d="M14 66 C 14 46, 26 32, 40 29 C 46 28, 50 29, 52 30 C 48 52, 34 66, 14 66 Z" fill="#3c8d2f"/>
  <path id="stelo" d="M14 72 C 24 58, 34 46, 46 36" fill="none" stroke="#24561c" stroke-width="0.8"/>
</svg>`;
/** Il file trascinato sulla tela, come File ▸ Importa: le forme arrivano come tracciati, selezionate. */
async function svgFlower(p) {
  await emptyDesign(p);
  await p.evaluate(async (svg) => {
    const a = await import("/src/lib/actions.ts");
    await a.openDroppedFile(new File([svg], "fiore.svg", { type: "image/svg+xml" }));
  }, FLOWER_SVG);
  await wait(p, 800);
  await p.addStyleTag({ content: ".toasts { display: none !important; }" }); // «Caricato fiore.svg» copre la tela
}

// ---------------------------------------------------------------- B3: Varietà Creator e Frame Creator (module q)

/** Un testo nelle due lingue, per i pulsanti dei creatori. */
const L = (lang, it, en) => (lang === "it" ? it : en);
/** Strumenti ▸ Varietà Creator / Frame Creator: il pannello a sinistra, accanto al disegno. */
async function openCreator(p, name) {
  const tools = p.locator(".menubar button, .menubar [role=menuitem]", { hasText: /^(Strumenti|Tools)$/ }).first();
  await tools.click();
  await wait(p, 300);
  await p.locator("[role=menu] [role=menuitem]", { hasText: name }).first().click();
  await wait(p, 600);
}
const creator = (p) => p.locator('.props[data-nova="q"]');
/** Un pulsante del pannello dal suo testo esatto. */
const qButton = (p, text) => creator(p).locator("button", { hasText: new RegExp(`^${text.replace(/[()]/g, "\\$&")}$`) }).first();
/** Un numero del pannello: il campo, un valore, Invio. */
async function qNum(input, v) {
  await input.click();
  await input.fill(String(v));
  await input.press("Enter");
  await wait(p_wait, 300);
}
let p_wait = null;
/** Il campo numerico dentro l'etichetta che contiene `label`. */
const qField = (p, label) => creator(p).locator("label", { hasText: label }).locator("input").first();
/** Un passo dei quattro (open, make, try, save). */
const qStep = async (p, step) => {
  await creator(p).locator(`[data-step="${step}"]`).first().click();
  await wait(p, 500);
};
/** Il pannello a sinistra. */
const leftClip = (p) => clipOf(p, [".side-panel:not(.inspector)"], 0);
/** Il pannello a sinistra e la tela. */
const leftAndCanvas = () => ({ x: 0, y: 134, width: 1600, height: 886 });
/** Un rettangolo a riempimento tatami (x, y, w, h in mm), selezionato. */
const tatamiRect = (p, lang, x, y, w, h, color = "#1f4fa0") => p.evaluate(async ([lang, x, y, w, h, color]) => {
  const { shape } = await import("/src/nova/satin-tools/fixtures.ts");
  const m = await import("/src/store.ts");
  const th = m.useStore.getState().ensureThread(color, lang === "it" ? "Blu" : "Blue");
  const o = { ...shape("r" + x + y, [[[x, y], [x + w, y], [x + w, y + h], [x, y + h]]]), name: lang === "it" ? "Rettangolo" : "Rectangle", thread: th };
  m.useStore.getState().addObjects([o]);
  m.useStore.getState().select([o.id]);
}, [lang, x, y, w, h, color]);
/** La varietà degli esempi: lunghezze 4 e 2 mm, righe spostate 0 e 50 %. */
async function newVariety(p, lang) {
  p_wait = p;
  await openCreator(p, /Varietà Creator|Variety Creator/);
  await qButton(p, L(lang, "Nuova per tatami", "New for tatami")).click();
  await wait(p, 500);
  await creator(p).locator('button[aria-label="' + L(lang, "Aggiungi una lunghezza", "Add a length") + '"]').click();
  await wait(p, 300);
  await qNum(creator(p).locator('[data-q-length="1"] input'), 2);
  await wait(p, 800);
}
/** Il telaio degli esempi: 80 × 80 mm, angoli stondati di 15 mm. */
async function newFrame(p, lang) {
  p_wait = p;
  await openCreator(p, /Frame Creator/);
  await qButton(p, L(lang, "Nuovo telaio", "New hoop")).click();
  await wait(p, 500);
  await qNum(qField(p, L(lang, "Larghezza", "Width")), 80);
  await qNum(qField(p, L(lang, "Altezza", "Height")), 80);
  await qNum(qField(p, L(lang, "Raggio degli angoli", "Corner radius")), 15);
}
/** Il nome nel passo «Salva». */
async function qName(p, name) {
  const input = qField(p, /^(Nome|Name)$/);
  await input.click();
  await input.fill(name);
  await input.press("Enter");
  await wait(p, 300);
}

// ---------------------------------------------------------------- le schermate
// Ogni voce: do(p, lang) prepara la schermata; clip(p) il ritaglio (niente: la finestra intera);
// save(p, path) al posto della schermata, per la scheda di lavoro (PDF reso in PNG da pdftoppm).

// ---------------------------------------------------------------- B99: figure ritagliate sul disegno, con etichette

/** Il rettangolo (px) dei punti del disegno (s.plan), con un margine in px. */
async function designClip(p, pad = 24, extra = {}) {
  const r = await run(p, `const pl = s.plan; const c = document.querySelector(".canvas-wrap canvas:last-of-type").getBoundingClientRect();
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (let i = 0; i < pl.flags.length; i++) { if (pl.flags[i] & 31) continue; const x = pl.coords[2 * i], y = pl.coords[2 * i + 1];
      x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    const X = (x) => c.left + s.view.ox + x * s.view.scale, Y = (y) => c.top + s.view.oy + y * s.view.scale;
    return { x: X(x0), y: Y(y0), x2: X(x1), y2: Y(y1) };`);
  const x = Math.max(0, r.x - pad - (extra.left ?? 0)), y = Math.max(0, r.y - pad - (extra.top ?? 0));
  return { x, y, width: Math.min(W, r.x2 + pad + (extra.right ?? 0)) - x, height: Math.min(H, r.y2 + pad + (extra.bottom ?? 0)) - y };
}
/** Etichette scritte sulla finestra, in px della finestra: [testo, x, y, allineamento]. */
async function labels(p, list, size = 26) {
  await p.evaluate(([list, size]) => {
    for (const [t, x, y, al = "left"] of list) {
      const b = document.createElement("div");
      b.textContent = t;
      b.setAttribute("data-wiki-badge", "");
      Object.assign(b.style, { position: "fixed", left: `${al === "center" ? x - 300 : x}px`, top: `${y}px`, width: al === "center" ? "600px" : "auto",
        textAlign: al, font: `bold ${size}px/1.2 DejaVu Sans, Arial, sans-serif`, color: "#111", background: "rgba(255,255,255,0.92)",
        padding: "2px 6px", zIndex: 99999, pointerEvents: "none", whiteSpace: "nowrap" });
      document.body.appendChild(b);
    }
  }, [list, size]);
}
/** Una scritta nuova col testo dato, nel punto (mm) dato; resta selezionata. */
async function writeText(p, text, mx, my) {
  await press(p, "t");
  await clickAt(p, mx, my);
  await wait(p, 500);
  await p.keyboard.press("Control+a");
  await p.keyboard.type(text);
  await p.keyboard.press("Escape");
  await wait(p, 1500);
  await waitPlan(p);
}

const SHOTS = {

  // ------------------------------------------------ README della 0.3 (docs/readme/)
  // 2 Penna: un tracciato a S in corso, con le maniglie delle curve
  "readme-02-penna": {
    dir: "readme",
    async do(p) {
      await emptyDesign(p);
      await run(p, `s.setTool("pen")`);
      await clickAt(p, 15, 70);
      await dragAt(p, [38, 30], [52, 30]);
      await dragAt(p, [62, 70], [76, 70]);
      const [x, y] = await px(p, 86, 32);
      await p.mouse.move(x, y, { steps: 8 });
      await wait(p, 300);
    },
    clip: canvasClip,
  },
  // 3 Colonna satin: una S con la larghezza che cresce e cala, vista realistica
  "readme-03-satin": {
    dir: "readme",
    async do(p) {
      await emptyDesign(p);
      await run(p, `s.setTool("satin")`);
      // la larghezza del punto successivo con la rotella, sul posto del punto
      const wheelAt = async (mx, my, dy) => {
        const [x, y] = await px(p, mx, my);
        await p.mouse.move(x, y);
        for (let i = 0; i < Math.abs(dy); i++) await p.mouse.wheel(0, dy < 0 ? -100 : 100);
        await wait(p, 150);
      };
      await wheelAt(15, 75, 12);
      await clickAt(p, 15, 75);
      await wheelAt(40, 35, -45);
      await dragAt(p, [40, 35], [52, 30]);
      await wheelAt(62, 68, 10);
      await dragAt(p, [62, 68], [74, 70]);
      await wheelAt(86, 28, 40);
      await clickAt(p, 86, 28);
      await press(p, "Enter");
      await look(p, "realistic");
      await press(p, "Minus");
    },
    clip: canvasClip,
  },
  // 4 Satin a due binari: clic alternati sui due binari, poi la vista realistica
  "readme-04-due-binari": {
    dir: "readme",
    async do(p) {
      await emptyDesign(p);
      await press(p, "w");
      const pts = [[18, 78], [30, 86], [30, 50], [46, 58], [48, 26], [64, 36], [70, 14], [82, 26]];
      for (const [x, y] of pts) await clickAt(p, x, y);
      await press(p, "Enter");
      await look(p, "realistic");
      await press(p, "Minus");
    },
    clip: canvasClip,
  },
  // 5 Dividi e dirigi sulla «k»: i due tagli (verdi) e tre linee di direzione (rosse), prima di Invio
  "readme-05-dividi": {
    dir: "readme",
    async do(p) {
      await letterK(p);
      await press(p, "k");
      await dragAt(p, kp([2, 5]), kp([2, 7.5]));
      await dragAt(p, kp([4, 7]), kp([6, 9]));
      await dragAt(p, kp([-0.3, 10]), kp([2.3, 10]), "right");
      await dragAt(p, kp([3.1, 8.15]), kp([3.9, 7.35]), "right");
      await dragAt(p, kp([5.6, 3.7]), kp([7.4, 4.3]), "right");
      await wait(p, 400);
    },
    clip: canvasClip,
  },
  // 1 La «k» di prova divisa con Dividi e dirigi, S in cima all'asta ed E in fondo
  // alla gamba: i punti che avanzano in ordine, vista realistica (una GIF sola, senza testo)
  // 7.3 Il Creatore di font (ramo claude/modulo-k-font-creator): le tappe nel pannello (k-10)
  "07-03-apertura": {
    async do(p) {
      await openFontCreator(p);
      await wait(p, 600);
    },
    clip: (p) => fontPanelClip(p),
  },
  // la barra rossa del modo (k-11): il nome del font, le cinque tappe, «Esci»
  "07-03-barra": {
    async do(p) {
      await openFontCreator(p);
      await demoFont(p, "letters");
    },
    clip: (p) => clipOf(p, ['[data-nova-anchor="k.mode"]'], 0),
  },
  // il banco della tappa 3 (k-12): la cassa sopra la tela, la lettera aperta, la riga di prova sotto
  "07-03-banco": {
    async do(p) {
      await openFontCreator(p);
      await demoFont(p, "letters");
      await p.evaluate(async () => (await import("/src/nova/font-creator/session.ts")).openCell("A"));
      await wait(p, 600);
      await run(p, `s.setViewMode("stitch")`);
      await wait(p, 800);
    },
    clip: (p) => clipOf(p, ['[data-nova-anchor="k.cassa"]', ".canvas-wrap", '[data-nova-anchor="k.prova"]'], 0),
  },
  "07-03-imposta": {
    async do(p) {
      await openFontCreator(p);
      await demoFont(p, "setup");
    },
    clip: (p) => fontPanelClip(p),
  },
  "07-03-contorni": {
    async do(p) {
      await openFontCreator(p);
      await demoFont(p, "outlines");
      await p.locator('[data-nova-anchor="k.load"] input[type=file]').setInputFiles(join(ROOT, "ui", "public", "fonts", "BebasNeue-Regular.ttf"));
      await wait(p, 1500);
    },
    clip: (p) => fontPanelClip(p),
  },
  "07-03-lettere": {
    async do(p) {
      await openFontCreator(p);
      await demoFont(p, "letters");
      await p.evaluate(async () => (await import("/src/nova/font-creator/session.ts")).openCell("A"));
      await wait(p, 600);
      await run(p, `s.setViewMode("stitch")`);
      await wait(p, 800);
    },
  },
  "07-03-spazio": {
    async do(p) {
      await openFontCreator(p);
      await demoFont(p, "spacing");
    },
    clip: (p) => fontPanelClip(p),
  },
  "07-03-salva": {
    async do(p) {
      await openFontCreator(p);
      await demoFont(p, "save");
      await p.locator('[data-nova-anchor="k.check"]').click();
      await wait(p, 400);
    },
    clip: (p) => fontPanelClip(p),
  },
  // 7.3 Condividere (B24): la tappa 5 con i tre riquadri «Il tuo lavoro» e i due «Da condividere»
  // 7.3, «Installare un font .nsd» (B27): la finestra «Font da installare» con un font esportato vero.
  // Il file non è nel repository (quasi 800 KB): il percorso di «NOVA Base.nsd» si dà con FONT_NSD.
  // Senza il file la voce si ferma e lo dice.
  "07-03-installa": {
    async do(p) {
      const path = process.env.FONT_NSD || "";
      if (!path || !existsSync(path)) throw new Error(`manca il font .nsd per la schermata: indica il file con FONT_NSD=… (${path || "non dato"})`);
      const b64 = readFileSync(path).toString("base64");
      await p.evaluate(async (b64) => {
        const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
        const { readFontFile } = await import("/src/nova/font-creator/nsdFont.ts");
        const { NsdInstallWindow } = await import("/src/nova/font-creator/NsdInstall.tsx");
        // React come lo carica il programma (lo stesso modulo, con la sua versione)
        const dep = (re) => performance.getEntriesByType("resource").map((e) => e.name).find((n) => re.test(n));
        const R = await import(dep(/\/\.vite\/deps\/react\.js/));
        const D = await import(dep(/\/\.vite\/deps\/react-dom_client\.js/));
        const createElement = R.createElement ?? R.default.createElement;
        const createRoot = D.createRoot ?? D.default.createRoot;
        const host = document.createElement("div");
        document.body.appendChild(host);
        // un font che sul computer non c'è ancora: la finestra come la vede chi lo apre la prima volta
        createRoot(host).render(createElement(NsdInstallWindow, { file: readFontFile(bytes), b: { kind: "new", other: "" }, onDone: () => {} }));
      }, b64);
      await wait(p, 800);
    },
    clip: (p) => clipOf(p, [".dialog"], 0),
  },
  "07-03-condividi": {
    async do(p) {
      await openFontCreator(p);
      await demoFont(p, "save");
      await p.evaluate(() => document.querySelector('[data-nova-anchor="k.zip"]')?.scrollIntoView({ block: "end" }));
      await wait(p, 500);
    },
    clip: (p) => fontPanelClip(p),
  },
  // 7.4 (B24): una «L» fatta di una colonna sola che gira nell'angolo, con lo stile «Normale» dello strumento Angoli
  "07-04-l": {
    async do(p) {
      await openFontCreator(p);
      await p.evaluate(async () => {
        const { defaultStitch } = await import("/src/lib/geometry.ts");
        const { newFont } = await import("/src/nova/font-creator/model.ts");
        const S = await import("/src/nova/font-creator/session.ts");
        const rail = (pts) => ({ closed: false, nodes: pts.map((q) => ({ p: q })) });
        const l = { id: "l", name: "l", thread: "k1", visible: true, locked: false, trimAfter: false, stopAfter: false, stitch: defaultStitch("satin"),
          paths: [rail([[0, -15], [0, 0], [8, 0]]), rail([[2.2, -15], [2.2, -1.4], [8, -1.4]])] };
        const f = newFont();
        f.info = { ...f.info, name: "Bastoni" };
        f.glyphs.L = { ...(f.glyphs.L ?? {}), reference: [], margins: null, rtlObjects: [], edited: [], status: "done", objects: [l] };
        S.startFont(f);
        S.goTappa("letters");
        S.openCell("L");
      });
      await wait(p, 700);
      await p.evaluate(async () => (await import("/src/nova/satin-tools/cornerTool.ts")).applyStyle("l", "normal", null));
      await wait(p, 700);
      await run(p, `s.setViewMode("stitch")`);
      await wait(p, 900);
    },
    clip: (p) => clipOf(p, [".canvas-wrap"], 0),
  },
  // 7.1 una scritta su una riga dritta con «Distanza fra le lettere» Uguale e «Rasafilo oltre» Scelto (#616, #617)
  "07-01-distanza": {
    async do(p) {
      await emptyDesign(p);
      await press(p, "t");
      await clickAt(p, 30, 50);
      await wait(p, 500);
      await p.keyboard.press("Control+a");
      await p.keyboard.type("Hotel Miramonti");
      await p.keyboard.press("Escape");
      await wait(p, 1500);
      await waitPlan(p);
      await run(p, `s.setTool("select"); s.select(s.doc.objects.filter((o) => o.text).map((o) => o.id))`);
      await wait(p, 800);
      await p.locator('[data-nova="letterGap"] button').nth(1).click();
      await wait(p, 1200);
      await p.locator('[data-nova="trimOver"] button').nth(1).click();
      await wait(p, 1200);
      await waitPlan(p);
      await look(p, "stitch", true);
      await p.locator('[data-nova="trimOver"]').scrollIntoViewIfNeeded();
      await wait(p, 400);
    },
    clip: async (p) => {
      const r = await p.evaluate(() => {
        const rows = [...document.querySelectorAll(".side-panel.inspector .row")];
        const a = document.querySelector('[data-nova="letterGap"]')?.closest(".row");
        const b = document.querySelector('[data-nova="trimOver"]')?.closest(".row");
        const i = rows.indexOf(a), j = rows.indexOf(b);
        const sel = rows.slice(Math.max(0, i - 2), j + 1).map((e) => e.getBoundingClientRect());
        return { x: Math.min(...sel.map((q) => q.left)), y: Math.min(...sel.map((q) => q.top)), x2: Math.max(...sel.map((q) => q.right)), y2: Math.max(...sel.map((q) => q.bottom)) };
      });
      return { x: r.x - 8, y: r.y - 6, width: r.x2 - r.x + 16, height: r.y2 - r.y + 14 };
    },
  },
  // 1.2 (B99): la barra degli strumenti come striscia, col nome e il tasto sotto ogni pulsante (i suggerimenti del programma)
  "01-02-strumenti": {
    async do(p) {
      await emptyDesign(p);
      await wait(p, 600);
      await p.evaluate(() => {
        const btns = [...document.querySelectorAll(".toolrail button")].filter((b) => b.offsetParent && b.title);
        const box = document.createElement("div");
        box.id = "wiki-strip";
        Object.assign(box.style, { position: "fixed", left: "0", top: "0", width: "1500px", background: "#fff", zIndex: 99998,
          display: "flex", flexWrap: "wrap", padding: "14px 10px", gap: "10px 0" });
        for (const b of btns) {
          // il nome: fino al primo «:», « —» o « (»; il tasto: l'ultimo «(…)» di una lettera o due, o quello subito dopo il nome
          const ti = b.title.trim();
          const name = ti.split(/:\s| — |\s\(/)[0].trim();
          const k = ti.match(/\(([^()]{1,12})\)\s*$/) || ti.slice(name.length).match(/^\s*\(([^()]{1,12})\)/);
          const m = k ? [null, name, k[1]] : null;
          const t = name;
          const cell = document.createElement("div");
          Object.assign(cell.style, { width: "150px", display: "flex", flexDirection: "column", alignItems: "center", gap: "8px" });
          const c = b.cloneNode(true);
          c.classList.remove("on");
          Object.assign(c.style, { transform: "scale(2)", transformOrigin: "center", margin: "14px 0 10px" });
          const lab = document.createElement("div");
          lab.innerHTML = m ? `${m[1]}<br><b>${m[2]}</b>` : t;
          Object.assign(lab.style, { font: "18px/1.25 DejaVu Sans, Arial, sans-serif", color: "#111", textAlign: "center", padding: "0 4px" });
          cell.append(c, lab);
          box.appendChild(cell);
        }
        document.body.appendChild(box);
      });
      await wait(p, 500);
    },
    clip: (p) => clipOf(p, ["#wiki-strip"], 0),
  },
  // 4.7 (B99): la tavola delle varietà, un riquadro per varietà col nome, come le mostra la finestra Varietà (Tutte):
  // una per il tatami (su un rettangolo) e una per il satin (su una colonna)
  ...Object.fromEntries(["tatami", "satin"].map((kind) => [`04-07-tavola-${kind}`, {
    async do(p, lang) {
      await p.setViewportSize({ width: 1920, height: 3000 });
      await wait(p, 400);
      if (kind === "tatami") {
        await emptyDesign(p);
        await tatamiRect(p, lang, 25, 30, 50, 40);
      } else await satinW(p, lang, [[20, 60], [80, 60]], 6);
      await run(p, `s.select([s.doc.objects[0].id])`);
      await wait(p, 600);
      await p.evaluate(() => document.querySelector("[data-q-variety]")?.scrollIntoView({ block: "center" }));
      await p.locator('[data-nova-anchor="n.list"]').click();
      await wait(p, 800);
      await p.locator("[data-q-shelf]").first().click();
      await wait(p, 600);
      // la finestra si allunga e si allarga: tutti i riquadri insieme, senza scorrere
      await p.evaluate(() => {
        const w = document.querySelector("[data-q-window]");
        Object.assign(w.style, { height: "auto", width: "1240px", top: "10px", right: "auto", left: "10px", transform: "none" });
        const g = w.querySelector("[data-q-tiles]");
        Object.assign(g.style, { overflowY: "visible" });
        g.parentElement.style.minHeight = "auto";
        w.querySelector("nav").style.display = "none";
      });
      for (let i = 0; i < 120; i++) {
        const wait_ = await p.evaluate(() => document.querySelectorAll('[data-q-window] [data-q-picture="wait"]').length);
        if (!wait_) break;
        await wait(p, 500);
      }
      await wait(p, 800);
    },
    // la viewport qui è alta 3000 px: il ritaglio non si ferma all'altezza solita
    clip: (p) => p.evaluate(() => {
      const r = document.querySelector("[data-q-window] [data-q-tiles]").getBoundingClientRect();
      return { x: r.left, y: r.top, width: r.width, height: r.height };
    }),
  }])),
  // 7.2 (B99): la finestra Font sui caratteri da ricamo, Tutti, con le parti numerate (schede, di chi, ricerca, gruppi, parole chiave, una scheda, i pulsanti in fondo)
  "07-02-finestra-font": {
    async do(p, lang) {
      await emptyDesign(p);
      await writeText(p, "Anna", 60, 50);
      await run(p, `s.select([s.doc.objects[0].id]); s.setDialog("fonts")`);
      await wait(p, 1500);
      await p.locator(".font-tabs .seg").first().locator("button").first().click();
      await wait(p, 600);
      await p.locator('[data-nova="fontsOf"] button').last().click();
      await wait(p, 600);
      for (let i = 0; i < 60; i++) {
        if (await p.evaluate(() => document.querySelectorAll(".font-grid .font-card").length > 6)) break;
        await wait(p, 500);
      }
      await wait(p, 4000);
      // la finestra più bassa: due file di schede, il resto scorre (B99: la figura deve stare bassa nella pagina)
      await p.evaluate(() => { const d = document.querySelector(".dialog"); d.style.height = "600px"; d.style.maxHeight = "600px"; });
      await wait(p, 600);
      await badges(p, [
        [1, ".font-tabs .seg", "l"],
        [2, '[data-nova="fontsOf"]', "tl", 40, -34],
        [3, ".font-tabs .ctx-field", "r"],
        [4, '[data-nova="fontGroups"]', "l"],
        [5, ".font-grid .font-card", "tr", 40, 0],
        [6, ".dialog-foot", "l"],
      ]);
    },
    clip: (p) => clipOf(p, [".dialog"], 56),
  },
  // 9.1 (B99): la finestra Colori dei fili con le parti numerate, e una riga dell'elenco ingrandita
  "09-01-finestra-fili": {
    async do(p, lang) {
      await demoDesign(p, lang);
      await run(p, `s.setDialog("threads")`);
      await wait(p, 2500);
      await badges(p, [
        [1, ".tm-top", "l"],
        [2, ".fit-strip, .seq-strip", "l"],
        [3, ".tm-fitbar", "l"],
        [4, ".tm-list", "tl", -26, 30],
        [5, ".tm-chart", "tr", 40, 0],
        [6, ".dialog-foot", "l"],
      ]);
    },
    clip: (p) => clipOf(p, [".dialog"], 56),
  },
  "09-01-riga": {
    async do(p, lang) {
      await demoDesign(p, lang);
      await run(p, `s.setDialog("threads")`);
      await wait(p, 2500);
      await p.evaluate(() => {
        const r = document.querySelector(".tm-list .tm-row");
        for (let e = r.parentElement; e && e !== document.body; e = e.parentElement) e.style.overflow = "visible";
        Object.assign(r.style, { transform: "scale(1.6)", transformOrigin: "top left", position: "relative", zIndex: 9999, background: "var(--bg)" });
        r.setAttribute("data-wiki-riga", "");
      });
      await wait(p, 500);
    },
    clip: (p) => clipOf(p, ["[data-wiki-riga]"], 1),
  },
  // 9.2 (B99): lo stesso logo con i colori originali e con i rocchetti abbinati (cartella a destra, Madeira Rayon, Fedele), affiancati, vista realistica
  "09-02-prima-dopo": {
    async do(p, lang) {
      await demoDesign(p, lang);
      // colori di partenza fuori cartella, come da un'immagine
      await run(p, `const c = ["#3b6fc4", "#d9543f", "#c9b13a"]; s.setDoc({ ...s.doc, threads: s.doc.threads.map((th, i) => ({ ...th, color: c[i] })) })`);
      await wait(p, 600); await waitPlan(p);
      await run(p, `s.select([])`);
      await look(p, "realistic");
      await wait(p, 1500);
      const clip = await designClip(p, 30);
      const a = (await p.screenshot({ clip })).toString("base64");
      await run(p, `s.setDialog("threads")`);
      await wait(p, 1500);
      await p.locator(".tm-fitbar select").selectOption("chart:");
      await wait(p, 400);
      await p.locator(".tm-fitbar .btn.primary").click();
      await wait(p, 1500);
      await run(p, `s.setDialog(null)`);
      await wait(p, 800); await waitPlan(p); await wait(p, 1200);
      const b = (await p.screenshot({ clip })).toString("base64");
      const names = await run(p, `return s.doc.threads.map((t) => (t.brand ? t.brand + " " : "") + (t.code ?? "") )`);
      await p.evaluate(([a, b, w, h, lang, names]) => {
        const box = document.createElement("div");
        box.id = "wiki-pd";
        Object.assign(box.style, { position: "fixed", left: "0", top: "0", zIndex: 99999, background: "#fff", display: "flex", gap: "24px", padding: "16px", font: "bold 22px/1.3 DejaVu Sans, Arial, sans-serif", color: "#111" });
        const col = (src, t, sub) => `<div style="display:flex;flex-direction:column;align-items:center;gap:8px"><img src="data:image/png;base64,${src}" style="width:${w}px;height:${h}px"><div>${t}</div><div style="font-weight:normal;font-size:17px">${sub}</div></div>`;
        box.innerHTML = col(a, lang === "it" ? "I colori originali" : "The original colours", "#3B6FC4 · #D9543F · #C9B13A") +
          col(b, lang === "it" ? "Abbinati ai rocchetti (Madeira Rayon, Fedele)" : "Fitted to spools (Madeira Rayon, Faithful)", names.join(" · "));
        document.body.appendChild(box);
      }, [a, b, clip.width, clip.height, lang, names]);
      await wait(p, 500);
    },
    clip: (p) => clipOf(p, ["#wiki-pd"], 0),
  },
  // 10.2 (B99): un campione di densità fatto con Campioni di prova: cinque colonne satin, Spaziatura (densità) che cresce di 0,05 mm,
  // vista realistica, il valore scritto sotto ogni striscia
  "10-02-campione-densita": {
    async do(p, lang) {
      await satinW(p, lang, [[30, 30], [30, 44]], 6);
      await run(p, `s.setDialog("swatches")`);
      await wait(p, 1000);
      const nums = p.locator(".dialog .dz-inline input");
      const set = async (i, v) => { await nums.nth(i).fill(String(v)); await nums.nth(i).press("Enter"); await wait(p, 200); };
      await set(0, 0.3); await set(1, 0.1); await set(2, 5); await set(3, 1); await set(4, 6);
      await p.locator(".dialog-foot .btn.primary").click();
      await wait(p, 1500); await waitPlan(p);
      await look(p, "realistic");
      await p.addStyleTag({ content: ".toasts { display: none !important; }" });
      await wait(p, 2500);
      const marks = await p.evaluate(async () => {
        const { useStore } = await import("/src/store.ts");
        const { objectBoundsCached } = await import("/src/lib/geometry.ts");
        const s = useStore.getState();
        const r = document.querySelector(".canvas-wrap canvas:last-of-type").getBoundingClientRect();
        return s.doc.objects.map((o) => {
          const b = objectBoundsCached(o);
          return { x: r.left + s.view.ox + (b.x + b.w / 2) * s.view.scale, y: r.top + s.view.oy + (b.y + b.h) * s.view.scale + 12, v: (o.stitch.spacing ?? 0).toFixed(2) };
        });
      });
      const c = await designClip(p, 24);
      const img = (await p.screenshot({ clip: c })).toString("base64");
      await p.evaluate(([img, c, marks, lang]) => {
        const box = document.createElement("div");
        box.id = "wiki-cd";
        Object.assign(box.style, { position: "fixed", left: "0", top: "0", zIndex: 99999, background: "#fff", width: `${c.width}px` });
        box.innerHTML = `<img src="data:image/png;base64,${img}" style="display:block;width:${c.width}px;height:${c.height}px">` +
          `<div style="position:relative;height:44px;font:bold 24px/44px DejaVu Sans, Arial, sans-serif;color:#111">` +
          marks.map((m) => `<span style="position:absolute;left:${m.x - c.x - 100}px;width:200px;text-align:center">${lang === "it" ? m.v.replace(".", ",") : m.v} mm</span>`).join("") + `</div>`;
        document.body.appendChild(box);
      }, [img, c, marks, lang]);
      await wait(p, 400);
    },
    clip: (p) => clipOf(p, ["#wiki-cd"], 0),
  },
  // 11.1 (B99): la finestra Esporta tagliata sulla colonna di destra (numeri, controlli, sequenza dei colori sulla macchina), con il formato di partenza
  "11-01-colonna-destra": {
    async do(p, lang) {
      await demoDesign(p, lang);
      // B99 secondo giro: un secondo pezzo blu lontano dal riquadro, cucito subito dopo: i rasafili sono più di uno (l'inglese di Filum dice «1 trims»)
      await p.evaluate(async (lang) => {
        const { shape } = await import("/src/nova/satin-tools/fixtures.ts");
        const m = await import("/src/store.ts");
        const S = () => m.useStore.getState();
        const blu = S().ensureThread("#1f4fa0", lang === "it" ? "Blu" : "Blue");
        const o = { ...shape("q", [[[84, 52], [94, 52], [94, 62], [84, 62]]]), name: lang === "it" ? "Quadretto" : "Square", thread: blu };
        S().addObjects([o]);
        S().reorder(o.id, 1);
      }, lang);
      await wait(p, 600);
      await waitPlan(p);
      await run(p, `s.setDialog("export")`);
      await wait(p, 3000);
      await badges(p, [
        [1, ".xp-main .stats-grid", "l"],
        [2, ".xp-main .xp-checks", "l"],
        [3, ".xp-main .exp-colours", "l"],
      ]);
    },
    clip: (p) => clipOf(p, [".xp-main .stats-grid", ".xp-main .xp-checks", ".xp-main .exp-colours"], 56),
  },
  // 3.6 (B99): la stessa stella con ognuno dei nove effetti, alle opzioni di partenza (DEFAULT_EFFECTS), col nome sotto; vista realistica
  "03-06-effetti": {
    async do(p, lang) {
      const cells = await p.evaluate(async (lang) => {
        const m = await import("/src/store.ts");
        const { shape } = await import("/src/nova/satin-tools/fixtures.ts");
        const { applyEffect, DEFAULT_EFFECTS } = await import("/src/lib/shapeOps.ts");
        const { EFFECTS } = await import("/src/components/ShapeEffects.tsx");
        const S = () => m.useStore.getState();
        S().setDoc(m.emptyDoc());
        const th = S().ensureThread("#1f4fa0", lang === "it" ? "Blu" : "Blue");
        const star = (cx, cy) => Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 3.5 : 8; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; });
        const list = [{ id: null, label: lang === "it" ? "Di partenza" : "Starting shape" }, ...EFFECTS];
        const objs = [], cells = [];
        list.forEach((e, i) => {
          const cx = 10 + (i % 5) * 20, cy = 20 + Math.floor(i / 5) * 26;
          const o = { ...shape("e" + i, [star(cx, cy)]), name: e.label, thread: th };
          const box = { x: cx - 8, y: cy - 8, w: 16, h: 15 };
          if (e.id) o.paths = applyEffect(o.paths, e.id, DEFAULT_EFFECTS[e.id], box);
          objs.push(o); cells.push({ cx, cy: cy + 9.5, label: e.label });
        });
        S().addObjects(objs);
        return cells;
      }, lang);
      await wait(p, 800); await waitPlan(p);
      await look(p, "realistic");
      await wait(p, 2500);
      const c = await designClip(p, 24, { bottom: 50 });
      const pos = await Promise.all(cells.map((q) => px(p, q.cx, q.cy)));
      const img = (await p.screenshot({ clip: c })).toString("base64");
      await p.evaluate(([img, c, cells, pos]) => {
        const box = document.createElement("div");
        box.id = "wiki-fx";
        Object.assign(box.style, { position: "fixed", left: "0", top: "0", zIndex: 99999, background: "#fff", width: `${c.width}px`, height: `${c.height}px` });
        box.innerHTML = `<img src="data:image/png;base64,${img}" style="display:block;width:${c.width}px;height:${c.height}px">` +
          cells.map((q, i) => `<span style="position:absolute;left:${pos[i][0] - c.x - 125}px;top:${pos[i][1] - c.y}px;width:250px;text-align:center;font:bold 19px/1.2 DejaVu Sans, Arial, sans-serif;color:#111">${q.label}</span>`).join("");
        document.body.appendChild(box);
      }, [img, c, cells, pos]);
      await wait(p, 400);
    },
    clip: (p) => clipOf(p, ["#wiki-fx"], 0),
  },
  // 7.1 (B99): la stessa parola con «Distanza fra le lettere» Del font e Uguale, una sopra l'altra, in vista punti
  "07-01-del-font-uguale": {
    async do(p, lang) {
      await emptyDesign(p);
      await writeText(p, "AGRICOLA", 60, 40);
      await writeText(p, "AGRICOLA", 60, 72);
      const groups = await run(p, `return [...new Set(s.doc.objects.filter((o) => o.text).map((o) => o.text.group))]`);
      for (const g of groups) await p.evaluate(async ([g, f]) => (await import("/src/lib/textOps.ts")).updateText(g, f ? { size: 14, font: f } : { size: 14 }), [g, LETTERGAP_FONT]);
      await wait(p, 1500);
      await waitPlan(p);
      await run(p, `s.setTool("select"); s.select(s.doc.objects.filter((o) => o.text && o.text.group === a[0]).map((o) => o.id))`, groups[1]);
      await wait(p, 800);
      await p.locator('[data-nova="letterGap"] button').nth(1).click();
      await wait(p, 1500);
      await waitPlan(p);
      await look(p, "stitch");
      const c = await designClip(p, 24, { top: 60 });
      const ys = await run(p, `return a[0].map((g) => { const o = s.doc.objects.filter((o) => o.text && o.text.group === g); let y0 = 1e9, y1 = -1e9;
        const pl = s.plan; const ids = new Set(o.map((q) => s.doc.objects.indexOf(q)));
        for (let i = 0; i < pl.flags.length; i++) { if (pl.flags[i] & 31 || !ids.has(pl.objects[i])) continue; y0 = Math.min(y0, pl.coords[2 * i + 1]); y1 = Math.max(y1, pl.coords[2 * i + 1]); }
        const c = document.querySelector(".canvas-wrap canvas:last-of-type").getBoundingClientRect(); return c.top + s.view.oy + y0 * s.view.scale; })`, groups);
      await labels(p, [[L(lang, "Del font", "By the font"), c.x + 24, ys[0] - 52], [L(lang, "Uguale", "Equal"), c.x + 24, ys[1] - 52]]);
      this._clip = c;
    },
    clip(p) { return this._clip; },
  },
  // 7.1 (B99): una lettera a rami: la «A» di Base grande, vista punti col percorso dell'ago, S ed E
  "07-01-rami": {
    async do(p) {
      await emptyDesign(p);
      await writeText(p, "A", 60, 60);
      await run(p, `const t = s.doc.objects.filter((o) => o.text)[0]; s.updateObject ? 0 : 0; return t.id`);
      await p.locator('[data-nova="capHeight"] input, label:has-text("Altezza delle maiuscole") input, label:has-text("Cap height") input').first().fill("60").catch(() => {});
      await p.keyboard.press("Enter").catch(() => {});
      await wait(p, 1500);
      await waitPlan(p);
      await p.evaluate(async () => {
        const m = await import("/src/nova/needle-path/state.ts");
        await m.setNeedlePathSetting("enabled", true);
        await m.setNeedlePathSetting("dots", false);
      });
      await run(p, `s.setTool("select"); s.select(s.doc.objects.filter((o) => o.text).map((o) => o.id))`);
      await run(p, `s.setViewMode("stitch")`);
      await p.evaluate(async () => (await import("/src/lib/actions.ts")).fit("design"));
      await wait(p, 1200);
      this._clip = await designClip(p, 50);
    },
    clip(p) { return this._clip; },
  },
  // 7.5 (B96.4): un'immagine per font inclusa nella tabella: «ABC abc 123» (Polsino «mr», che cuce «M.R.»),
  // cucito, vista punti, tutti alla stessa scala (8 px per mm; la pagina li mostra a metà). L'altezza è quella più vicina a 15 mm che il
  // font permette (la sua misura, da minScale a maxScale), Ateneo Contorno Grande 35 mm; Polsino alla sua misura, 4 e 6 mm.
  // Un file per font, uguale per le due lingue: images/07-05-font-<nome>.png.
  "07-05-font": {
    langs: ["it"],
    async do(p) {
      await p.setViewportSize({ width: 3600, height: 1300 });
      await wait(p, 600);
    },
    async save(p) {
      // B101.2: le maiuscole alte uguali nella pagina, non la stessa scala vera: CAP pixel per l'altezza
      // a cui il font è cucito, qualunque sia; la misura è scritta accanto, nella pagina
      const CAP = 120, PAD = 2.5;
      const fonts = await p.evaluate(async () => (await (await fetch("/nsd-fonts/index.json")).json()).fonts);
      for (const f of fonts) {
        const lo = f.size * (f.minScale ?? 1), hi = f.size * (f.maxScale ?? 1);
        const size = /^Polsino/.test(f.name) ? f.size : Math.round(Math.min(hi, Math.max(lo, 15)) * 100) / 100;
        const word = /^Polsino/.test(f.name) ? "mr" : "ABC abc 123";
        const PX = CAP / size;
        // un telaio grande e senza griglia: intorno alla scritta solo il tessuto, senza bordi né linee di mezzo
        await p.evaluate(async () => {
          const m = await import("/src/store.ts");
          m.useStore.getState().setDoc({ ...m.emptyDoc(), hoop: { name: "600 × 400 mm", width: 600, height: 400 } });
          m.useStore.setState({ showGrid: false });
        });
        await p.evaluate(async ([key, word, size]) => {
          const { createTextAt } = await import("/src/lib/textOps.ts");
          await createTextAt([160, 60], word, { font: key, size });
        }, [f.key, word, size]);
        await wait(p, 1500);
        await waitPlan(p);
        await run(p, `s.select([]); s.setTool("select"); s.setViewMode("stitch")`);
        const box = await p.evaluate(async () => {
          const { objectBounds, unionBoxes } = await import("/src/lib/geometry.ts");
          const { useStore } = await import("/src/store.ts");
          return unionBoxes(useStore.getState().doc.objects.map(objectBounds));
        });
        const r = await p.locator(".canvas-wrap").boundingBox();
        await run(p, `s.setView({ scale: a[0], ox: a[1], oy: a[2] })`, PX, 20 - (box.x - PAD * 8 / PX) * PX, 20 - (box.y - PAD * 8 / PX) * PX);
        await wait(p, 900);
        const pad = PAD * 8 / PX; // lo stesso margine in pixel per tutti
        // 4 px in meno a sinistra e in alto: lì c'è il bordo dei righelli
        const clip = { x: r.x + 24, y: r.y + 24, width: Math.ceil((box.w + 2 * pad) * PX) - 4, height: Math.ceil((box.h + 2 * pad) * PX) - 4 };
        const name = f.name.toLowerCase().replace(/\s+/g, "-");
        await p.screenshot({ path: join(OUT, `07-05-font-${name}.png`), clip });
        console.log(`  ${f.name}: ${size} mm, ${box.w.toFixed(1)} × ${box.h.toFixed(1)} mm, ${clip.width} × ${clip.height} px`);
      }
    },
  },
  "readme-01-branching": {
    dir: "readme",
    langs: ["it"],
    async do(p) {
      await splitK(p);
      await look(p, "realistic");
    },
    async save(p) {
      const dir = join(README_OUT, ".frames");
      rmSync(dir, { recursive: true, force: true });
      mkdirSync(dir, { recursive: true });
      // la barra della simulazione si apre sotto la tela e la accorcia: prima la barra, poi adatta e ritaglio
      await run(p, "useStore.setState({ anim: { ...s.anim, playing: false, index: 0 } })");
      await wait(p, 600);
      await p.evaluate(async () => (await import("/src/lib/actions.ts")).fit("design"));
      await wait(p, 600);
      const clip = await canvasClip(p);
      const total = await run(p, "return s.plan.flags.length");
      const N = 90;
      for (let f = 0; f <= N; f++) {
        await run(p, "useStore.setState({ anim: { ...s.anim, playing: false, index: a[0] } })", Math.round((total * f) / N));
        await wait(p, 120);
        await p.screenshot({ path: join(dir, `f${String(f).padStart(3, "0")}.png`), clip });
      }
      await run(p, "useStore.setState({ anim: { ...s.anim, index: null } })");
      const gif = join(README_OUT, "readme-01-branching.gif");
      const vf = "scale=720:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=96[pal];[b][pal]paletteuse=dither=bayer:bayer_scale=4";
      execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", "12", "-i", join(dir, "f%03d.png"), "-vf", `tpad=stop_mode=clone:stop_duration=2.5,${vf}`, "-loop", "0", gif]);
      rmSync(dir, { recursive: true, force: true });
    },
  },
  // 12 La stessa «k» finita, vista punti
  "readme-12-k": {
    dir: "readme",
    async do(p) {
      await splitK(p);
      await look(p, "stitch");
    },
    clip: canvasClip,
  },
  // 16 Il Creatore di font (README 0.6): la barra rossa, il pannello della tappa 3, la cassa,
  // una lettera aperta in vista punti e la riga di prova
  "readme-16-font-creator": {
    dir: "readme",
    async do(p) {
      await openFontCreator(p);
      await demoFont(p, "letters");
      await p.evaluate(async () => (await import("/src/nova/font-creator/session.ts")).openCell("A"));
      await wait(p, 600);
      await run(p, `s.setViewMode("stitch")`);
      await wait(p, 800);
    },
    clip: (p) => clipOf(p, ['[data-nova-anchor="k.mode"]', '[data-nova-anchor="k.cassa"]', ".canvas-wrap", '[data-nova-anchor="k.prova"]'], 0),
  },
  // 1.2 L'area di lavoro
  // 6 Angoli del satin: una V larga 5 mm con gli angoli mitrali, vista punti
  // 17 Carving nelle Varietà: un rettangolo tatami con il carving Rombi di 10 mm, la riga Varietà
  // nel pannello Proprietà e la vista realistica
  "readme-17-carving": {
    dir: "readme",
    async do(p) {
      await emptyDesign(p);
      await press(p, "r");
      await dragAt(p, [20, 25], [80, 75]);
      await run(p, `s.setTool("select"); s.select([s.doc.objects[0].id])`);
      await wait(p, 500);
      // NOVAstitch (module q, 23/12, Architect, B25): the carvings are in the varieties window
      await p.locator('[data-nova-anchor="n.list"]').click();
      await p.locator('[data-q-tile="carve:diamonds"] [data-nova-anchor="n.item"]').click();
      await wait(p, 300);
      const size = p.locator('[data-nova-anchor="n.carve.size"] input');
      await size.fill("10");
      await size.press("Enter");
      await p.locator('[data-nova-anchor="n.list"]').scrollIntoViewIfNeeded();
      await look(p, "realistic", true);
    },
    clip: (p) => clipOf(p, [".canvas-wrap", ".side-panel.inspector"], 0),
  },
  "readme-06-angoli": {
    dir: "readme",
    async do(p) {
      await emptyDesign(p);
      await run(p, `s.setTool("satin")`);
      const [x, y] = await px(p, 22, 22);
      await p.mouse.move(x, y);
      for (let i = 0; i < 20; i++) await p.mouse.wheel(0, -100);
      await clickAt(p, 22, 22);
      await clickAt(p, 50, 80);
      await clickAt(p, 78, 22);
      await press(p, "Enter");
      await wait(p, 500);
      await p.locator('[data-nova-anchor="m.corners.mitred"]').first().click();
      await waitPlan(p);
      await look(p, "stitch");
    },
    clip: canvasClip,
  },
  // 7 Direzioni (D, al posto di Direzione dei punti): due guide su una colonna satin larga, vista punti
  "readme-07-direzione": {
    dir: "readme",
    async do(p) {
      await emptyDesign(p);
      await run(p, `s.setTool("satin")`);
      const [x, y] = await px(p, 15, 60);
      await p.mouse.move(x, y);
      for (let i = 0; i < 50; i++) await p.mouse.wheel(0, -100);
      await clickAt(p, 15, 60);
      await dragAt(p, [50, 40], [62, 40]);
      await clickAt(p, 85, 60);
      await press(p, "Enter");
      await wait(p, 500);
      await press(p, "d");
      await dragAt(p, [30, 38], [40, 56]);
      await dragAt(p, [64, 34], [58, 54]);
      await run(p, `s.setViewMode("stitch")`);
      await p.evaluate(async () => (await import("/src/lib/actions.ts")).fit("design"));
      await wait(p, 600);
      await press(p, "Minus");
    },
    clip: canvasClip,
  },
  // 8 Sfumatura: il cielo del disegno d'esempio in una sfumatura di colore, vista realistica
  "readme-08-sfumatura": {
    dir: "readme",
    async do(p, lang) {
      await demoDesign(p, lang);
      await run(p, `s.setTool("select"); s.select([s.doc.objects[0].id])`);
      await press(p, "g");
      await dragAt(p, [50, 18], [50, 42]);
      await waitPlan(p);
      await look(p, "realistic");
    },
    clip: canvasClip,
  },
  // 9 Scritte: «NOVAstitch» ad arco, vista realistica
  "readme-09-scritte": {
    dir: "readme",
    async do(p) {
      const FONT = process.env.READMEFONT === "mattone" ? "app.novastitch.font.nova-mattone" : "0d9e960f-44eb-4d99-acaf-3de30c8077d9";
      const SPACING = Number(process.env.READMESPACING ?? 1.4);
      await emptyDesign(p);
      await press(p, "t");
      await clickAt(p, 50, 60);
      await wait(p, 500);
      await p.keyboard.press("Control+a");
      await p.keyboard.type("NOVAstitch");
      await p.keyboard.press("Escape");
      await wait(p, 800);
      await p.evaluate(async ([font, spacing]) => {
        const { useStore } = await import("/src/store.ts");
        const { updateText } = await import("/src/lib/textOps.ts");
        const g = useStore.getState().doc.objects.find((o) => o.text)?.text?.group;
        // B89: in curva un font con le grazie, mai un corsivo (Lastra; READMEFONT=mattone per provare Mattone)
        if (g) await updateText(g, { font, arc: 120, size: 11, letterSpacing: spacing });
      }, [FONT, SPACING]);
      await waitPlan(p);
      await look(p, "realistic");
      await press(p, "Minus");
    },
    clip: canvasClip,
  },
  // 11 Partenze e arrivi: il disegno d'esempio con un oggetto selezionato, S/E sulla tela e la Sequenza
  "readme-11-sequenza": {
    dir: "readme",
    async do(p, lang) {
      await demoDesign(p, lang);
      await run(p, `s.setTool("select"); s.select([s.doc.objects[1].id])`);
      await wait(p, 600);
    },
  },
  // 13 Effetti speciali: una colonna satin su schiuma 3D e una toppa in applicazione, vista realistica
  "readme-13-effetti": {
    dir: "readme",
    async do(p) {
      await emptyDesign(p);
      await run(p, `s.setTool("rect")`);
      await dragAt(p, [14, 30], [50, 78]);
      await wait(p, 400);
      await p.evaluate(async () => {
        const { useStore } = await import("/src/store.ts");
        const { defaultStitch } = await import("/src/lib/geometry.ts");
        const s = useStore.getState();
        const o = s.doc.objects.at(-1);
        s.updateStitch(o.id, defaultStitch("applique"));
      });
      await run(p, `s.setTool("satin")`);
      const [x, y] = await px(p, 62, 80);
      await p.mouse.move(x, y);
      for (let i = 0; i < 30; i++) await p.mouse.wheel(0, -100);
      await clickAt(p, 62, 80);
      await dragAt(p, [72, 40], [80, 30]);
      await clickAt(p, 88, 22);
      await press(p, "Enter");
      await wait(p, 400);
      await p.evaluate(async () => {
        const { useStore } = await import("/src/store.ts");
        const s = useStore.getState();
        const o = s.doc.objects.at(-1);
        s.updateStitch(o.id, { foam: { contourPasses: 1, densityFactor: 1.45, caps: true } });
      });
      await waitPlan(p);
      await look(p, "realistic");
      await press(p, "Minus");
    },
    clip: canvasClip,
  },
  // 14 Preset per tessuto: il pannello Disegno con la maglia scelta
  "readme-14-tessuto": {
    dir: "readme",
    async do(p) {
      await run(p, `s.setFabric("knit")`);
      await wait(p, 500);
      await run(p, `s.select([]); useStore.setState({ inspectorTab: "design" })`);
      await wait(p, 500);
    },
    clip: (p) => clipOf(p, [".side-panel.inspector"], 0),
  },
  // 15 La scheda di lavoro PDF del disegno d'esempio: la prima pagina, come immagine (pdftoppm)
  "readme-15-scheda": {
    dir: "readme",
    async do(p) {
      await openFlag(p);
    },
    async save(p, path) {
      const b64 = await p.evaluate(async () => {
        const { exportSheet } = await import("/src/nova/worksheet/export.ts");
        const { appIo } = await import("/src/nova/worksheet/export.ts");
        let out = null;
        await exportSheet({ fileName: "flag.dst" }, { ...appIo, saveAs: async (_n, bytes) => ((out = bytes), "flag.pdf"), toast() {} });
        let bin = "";
        for (const c of out) bin += String.fromCharCode(c);
        return btoa(bin);
      });
      const pdf = path.replace(/\.png$/, ".pdf");
      writeFileSync(pdf, Buffer.from(b64, "base64"));
      execFileSync("pdftoppm", ["-png", "-r", "110", "-f", "1", "-l", "1", "-H", "930", "-singlefile", pdf, path.replace(/\.png$/, "")]);
      rmSync(pdf);
    },
  },
  "01-02-area": {
    async do(p) {
      await badges(p, [
        // Coordinate fisse dove la finestra 1920 × 1080 è vuota, in italiano e in inglese.
        [1, [960, 22]],
        [2, [1062, 51]],
        [3, [1300, 86]],
        [4, [700, 118]],
        [5, [26, 880]],
        [6, [168, 820]],
        [7, ".canvas-wrap", "in"],
        [8, ".viewmodes", "l"],
        [9, ".side-panel.inspector", "tr", -25, 6],
        [10, [1370, 1038]],
        [11, [1760, 1054]],
      ]);
    },
  },
  "01-02-cerca-comandi": {
    async do(p) {
      await p.keyboard.press("Control+k");
      await wait(p, 400);
      await p.keyboard.type("satin");
      await wait(p, 400);
    },
    clip: (p) => clipOf(p, [".palette"], 12),
  },
  "01-02-menu-tela": {
    async do(p) {
      const box = await p.locator(".canvas-wrap").boundingBox();
      await p.mouse.click(box.x + 120, box.y + 120, { button: "right" });
      await wait(p, 400);
    },
    clip: (p) => clipOf(p, ["[role=menu]"], 12),
  },
  // 1.1 La lingua (menu Modifica)
  "01-01-lingua": {
    async do(p) {
      await openMenu(p, 1);
    },
    clip: (p) => clipOf(p, [".menubar .menu-btn.open", "[role=menu]"], 10),
  },
  // 1.3 Telaio e tessuto
  "01-03-disegno": {
    async do(p) {
      await run(p, `s.select([]); useStore.setState({ inspectorTab: "design" })`);
      await wait(p, 300);
    },
    clip: (p) => clipOf(p, [".side-panel.inspector"], 0),
  },
  "01-03-nuovo-telaio": {
    async do(p) {
      await run(p, `s.select([]); useStore.setState({ inspectorTab: "design" })`);
      await wait(p, 300);
      await p.locator(".side-panel.inspector .btn.sm").first().click();
      await wait(p, 500);
    },
    clip: (p) => clipOf(p, ["[data-nova=a] .dialog, [data-nova=a] [role=dialog]"], 12),
  },
  "01-03-macchina-nuovi": {
    async do(p) {
      // la scheda Assistito c'è nel programma per computer: come in 13-01-preferenze (B7)
      await assistedTab(p);
      await run(p, `s.openSettings("export")`);
      await wait(p, 500);
    },
    clip: (p) => clipOf(p, [".dialog"], 12),
  },
  // 1.4 Immagini da ricalcare
  "01-04-immagine": {
    async do(p) {
      await emptyDesign(p);
      await addPicture(p);
    },
  },
  // 2.1 La calibrazione dello schermo: aperta dalla scritta «non calibrato», con una misura scritta
  "02-01-calibra": {
    async do(p) {
      await p.locator('[data-nova-anchor="c.uncalibrated"]').click();
      await wait(p, 500);
      await p.locator('[data-nova-anchor="c.calibrate.measured"]').fill("132");
      await wait(p, 300);
    },
    clip: (p) => clipOf(p, ["[data-nova=c] .dialog, [data-nova=c] [role=dialog]"], 12),
  },
  // 2.2 Griglia da 5 mm, bersaglio, croce sulla tela con il braccio orizzontale allineato
  "02-02-aiuti": {
    async do(p) {
      await emptyDesign(p);
      await wait(p, 300);
      for (let i = 0; i < 3; i++) {
        await p.locator('[data-nova-anchor="c.gridStep"]').click();
        await wait(p, 200);
      }
      await p.locator('[data-nova-anchor="c.target"]').click();
      await p.locator('[data-nova-anchor="c.cursorMode"]').click();
      await wait(p, 300);
      await run(p, `s.setTool("pen")`);
      const box = await p.locator(".canvas-wrap").boundingBox();
      const [x, y] = [box.x + box.width / 2 - 220, box.y + box.height / 2 - 120];
      await p.mouse.click(x, y);
      await p.mouse.move(x + 150, y, { steps: 5 });
      await p.mouse.move(x + 300, y, { steps: 5 });
      await wait(p, 300);
    },
    clip: (p) => clipOf(p, [".canvas-wrap"], 0),
  },
  // 2.3 Vista punti a 6× con il percorso dell'ago e i puntini
  "02-03-percorso": {
    async do(p, lang) {
      // B86: senza il disegno d'esempio all'avvio la tela era vuota; ora il disegno di prova dei tre oggetti
      await demoDesign(p, lang);
      await p.evaluate(async () => {
        const m = await import("/src/nova/needle-path/state.ts");
        await m.setNeedlePathSetting("enabled", true);
        await m.setNeedlePathSetting("dots", true);
      });
      await run(p, `s.setViewMode("stitch")`);
      await p.evaluate(async () => (await import("/src/lib/actions.ts")).fit("design"));
      await wait(p, 500);
    },
    clip: canvasClip,
  },
  // 2.4 Il Righello che misura il sole del disegno d'esempio
  "02-04-righello": {
    async do(p) {
      await run(p, `s.setTool("ruler")`);
      // un punto del disegno (mm) sulla finestra (px)
      const at = (mx, my) => run(p, `const r = document.querySelector(".canvas-wrap canvas:last-of-type").getBoundingClientRect(); return [r.left + s.view.ox + a[0][0] * s.view.scale, r.top + s.view.oy + a[0][1] * s.view.scale]`, [mx, my]);
      // il sole: da un bordo all'altro, passando per il centro
      const [x0, y0] = await at(54, 36);
      const [x1, y1] = await at(74, 36);
      await p.mouse.move(x0, y0);
      await p.mouse.down();
      await p.mouse.move(x1, y1, { steps: 10 });
      await p.mouse.up();
      await wait(p, 300);
    },
    clip: (p) => clipOf(p, [".canvas-wrap"], 0),
  },
  // 4.1 Il pannello Proprietà di un riempimento del disegno d'esempio
  "04-01-proprieta": {
    async do(p, lang) {
      await demoDesign(p, lang);
      await run(p, `const o = s.doc.objects[0]; s.setTool("select"); s.select([o.id])`);
      await wait(p, 600);
    },
    clip: (p) => clipOf(p, [".side-panel.inspector"], 0),
  },
  // ------------------------------------------------ 1.0: Ottimizza (8.5–8.7), angoli (5.4), Assistito (13.1), README
  // 8.5 la conferma prima del calcolo
  "08-05-conferma": {
    async do(p) {
      await grandHotel(p);
      await optimiseButton(p).click();
      await wait(p, 500);
    },
    clip: dialogClip,
  },
  // 8.5 la finestra «Ottimizzazione in corso…» con le fasi
  "08-05-avanzamento": {
    async do(p) {
      await grandHotel(p);
      await optimiseButton(p).click();
      await wait(p, 500);
      await p.locator(".dialog .btn.primary").first().click();
      await p.locator('[data-nova-anchor="core.progress.phases"] li:nth-child(2)').waitFor();
      await wait(p, 700);
      await p.evaluate(() => { document.querySelectorAll(".dialog progress").forEach((e) => e.setAttribute("data-wiki", "")); });
    },
    clip: dialogClip,
  },
  // 8.5 / 8.7 dopo Ottimizza: il messaggio prima → dopo, «De-ottimizza» nella barra, una riga per oggetto nella Sequenza
  "08-07-dopo": {
    async do(p) {
      await grandHotel(p);
      await optimise(p);
      await badges(p, [
        [1, '[data-nova-anchor="core.deoptimize.button"]', "l"],
        [2, ".side-panel:not(.inspector)", "in", 40, 20],
        [3, ".toasts", "l"],
      ]);
    },
  },
  // 8.7 l'ordine scelto da Ottimizza non si cambia a mano
  "08-07-ordine-bloccato": {
    async do(p) {
      await grandHotel(p);
      await optimise(p);
      await p.evaluate(async () => { void (await import("/src/nova/core/orderLocked.tsx")).tellOrderLocked(); });
      await wait(p, 500);
    },
    clip: dialogClip,
  },
  // 8.7 Tessuto cambiato: su un disegno ottimizzato il tessuto non si cambia più (B274, #713); l'avviso esce quando si
  // apre un file ottimizzato per un altro tessuto: qui la finestra stessa (tellFabricChanged), come per 08-07-ordine-bloccato
  "08-07-tessuto": {
    async do(p) {
      await grandHotel(p);
      await optimise(p);
      await run(p, `useStore.setState({ toasts: [] })`);
      await p.evaluate(async () => { void (await import("/src/nova/core/fabricRecord.tsx")).tellFabricChanged(); });
      await wait(p, 800);
    },
    clip: dialogClip,
  },
  // 8.6 Disegno ▸ Ottimizzatore del percorso, aperta
  "08-06-ottimizzatore": {
    async do(p, lang) {
      await demoDesign(p, lang);
      await run(p, `s.select([]); useStore.setState({ inspectorTab: "design" })`);
      await wait(p, 300);
      await p.locator(".side-panel.inspector", { hasText: /OTTIMIZZATORE DEL PERCORSO|PATH OPTIMISER/i }).getByText(/^(Ottimizzatore del percorso|Path optimiser)$/i).first().click();
      await wait(p, 400);
      await p.locator(".side-panel.inspector").getByText(/^(Ottimizzatore del percorso|Path optimiser)$/i).first().evaluate((e) => e.scrollIntoView({ block: "start" }));
      await wait(p, 300);
    },
    clip: (p) => clipOf(p, [".side-panel.inspector"], 0),
  },
  // 5.4 (B96.3) i quattro stili affiancati: la stessa punta di una V in satin, ingrandita, in vista punti;
  // sotto ognuno il nome del pulsante (lo stile scelto con il suo pulsante nella riga Direzione)
  "05-04-stili": {
    async do() {},
    async save(p, path) {
      const lang = path.endsWith(".it.png") ? "it" : "en";
      const names = { normal: L(lang, "Normale", "Normal"), mitred: L(lang, "Mitrale", "Mitred"), capped: L(lang, "A cappuccio", "Capped"), overlap: L(lang, "Sovrapposto", "Overlap") };
      const shots = [];
      for (const style of ["normal", "mitred", "capped", "overlap"]) {
        await satinW(p, lang, [[32, 30], [50, 75], [68, 30]], 6);
        await p.locator(`[data-nova-anchor="m.corners.${style}"]`).click();
        await waitPlan(p);
        await wait(p, 3000);
        await waitPlan(p);
        await run(p, `s.select([]); s.setTool("select"); s.setViewMode("stitch")`);
        await run(p, `useStore.setState({ view: { ...s.view, scale: 16 } })`);
        await wait(p, 300);
        const [tx, ty] = await px(p, 50, 75);
        await run(p, `useStore.setState({ view: { ...s.view, ox: s.view.ox + a[0][0], oy: s.view.oy + a[0][1] } })`, [960 - tx, 600 - ty]);
        await wait(p, 900);
        const [cx, cy] = await px(p, 50, 75);
        shots.push((await p.screenshot({ clip: { x: cx - 200, y: cy - 210, width: 400, height: 380 } })).toString("base64"));
      }
      const cells = ["normal", "mitred", "capped", "overlap"].map((k, i) => `<div><img src="data:image/png;base64,${shots[i]}"><b>${names[k]}</b></div>`).join("");
      await p.goto("about:blank");
      await p.setContent(`<html><body style="margin:0;background:#fff"><div id="f" style="display:inline-flex;gap:16px;padding:12px;font:bold 30px Courier, monospace;color:#CC1219">${cells.replaceAll("<div>", '<div style="display:flex;flex-direction:column;align-items:center;gap:8px">').replaceAll("<img ", '<img style="width:400px;height:380px;border:1px solid #bbb" ')}</div></body></html>`);
      await wait(p, 300);
      await p.locator("#f").screenshot({ path });
    },
  },
  // 5.3 (B96.2) la serie sulla «k»: la forma piena scelta
  "05-03-1-forma": {
    async do(p) {
      await letterK(p);
      await zoomK(p);
    },
    clip: kClip,
  },
  // i tagli verdi, tasto sinistro
  "05-03-2-tagli": {
    async do(p) {
      await letterK(p);
      await zoomK(p);
      await press(p, "k");
      await kCuts(p);
      await wait(p, 400);
    },
    clip: kClip,
  },
  // le direzioni rosse, tasto destro
  "05-03-3-direzioni": {
    async do(p) {
      await letterK(p);
      await zoomK(p);
      await press(p, "k");
      await kCuts(p);
      await kDirections(p);
      await wait(p, 400);
    },
    clip: kClip,
  },
  // il risultato in vista punti
  "05-03-4-punti": {
    async do(p) {
      await kMade(p);
      await run(p, `s.select([]); s.setTool("select"); s.setViewMode("stitch")`);
      await wait(p, 800);
    },
    clip: kClip,
  },
  // come si cuce: i pezzi satin numerati nell'ordine, i passaggi nascosti tratteggiati, inizio e fine; dal piano del programma
  "05-03-5-cucitura": {
    async do(p) {
      await kMade(p);
      await run(p, `s.select([]); s.setTool("select"); s.setViewMode("stitch")`);
      await wait(p, 800);
      const parts = await run(p, `
        const pl = s.plan, objs = s.doc.objects, out = [];
        for (let i = 0; i < pl.flags.length; i++) {
          const o = pl.objects[i];
          if (o >= objs.length || pl.flags[i]) continue;
          const last = out[out.length - 1];
          const q = [pl.coords[2 * i], pl.coords[2 * i + 1]];
          if (last && last.o === o) last.pts.push(q);
          else out.push({ o, type: objs[o].stitch.type, under: /sottopunto|underlay/i.test(objs[o].name), pts: [q] });
        }
        return out.map((x) => ({ ...x, pts: x.pts.map((q) => [s.view.ox + q[0] * s.view.scale, s.view.oy + q[1] * s.view.scale]) }));`);
      if (process.env.WIKI_DEBUG) console.log(await run(p, `const g = s.doc.nova.splitGroups[0]; const pl = s.plan, n = pl.coords.length / 2; return JSON.stringify({ start: g.start, end: g.end, first: [pl.coords[0], pl.coords[1]], last: [pl.coords[2 * n - 2], pl.coords[2 * n - 1]], names: s.doc.objects.map((o) => o.name), stats: pl.stats.stitches + " " + pl.stats.trims + " " + pl.stats.jumps })`));
      const r = await canvasRect(p);
      await p.evaluate(([parts, left, top]) => {
        const box = document.querySelector(".canvas-wrap canvas:last-of-type").getBoundingClientRect();
        const ns = "http://www.w3.org/2000/svg";
        const svg = document.createElementNS(ns, "svg");
        svg.setAttribute("data-wiki-badge", "");
        Object.assign(svg.style, { position: "fixed", left: `${left}px`, top: `${top}px`, width: `${box.width}px`, height: `${box.height}px`, zIndex: 99990, pointerEvents: "none" });
        svg.innerHTML = `<defs><marker id="wa" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="#d35400"/></marker></defs><rect width="100%" height="100%" fill="rgba(255,255,255,0.55)"/>`;
        const add = (tag, at) => { const e = document.createElementNS(ns, tag); for (const [k, v] of Object.entries(at)) e.setAttribute(k, v); svg.appendChild(e); return e; };
        let n = 0;
        const all = parts.flatMap((x) => x.pts);
        for (const x of parts) {
          const d = x.pts.map((q, i) => `${i ? "L" : "M"}${q[0].toFixed(1)},${q[1].toFixed(1)}`).join(" ");
          if (x.type === "running") {
            if (x.under) add("path", { d, fill: "none", stroke: "#7a7a7a", "stroke-width": 2, "stroke-dasharray": "2 4" });
            else {
              // i passaggi più corti di 40 px (5 mm circa) non si disegnano: sono attacchi ai capi, non strade
              const seg = x.pts.slice(1).map((q, i) => Math.hypot(q[0] - x.pts[i][0], q[1] - x.pts[i][1]));
              const L = seg.reduce((a, b) => a + b, 0);
              if (L < 40) continue;
              add("path", { d, fill: "none", stroke: "#d35400", "stroke-width": 4, "stroke-dasharray": "10 6" });
              // una freccia a un terzo della strada (a metà c'è il numero del pezzo)
              let acc = 0, k = 0;
              while (k < seg.length - 1 && acc + seg[k] < L * 0.35) acc += seg[k++];
              const [a, b] = [x.pts[k], x.pts[k + 1]];
              add("path", { d: `M${a[0]},${a[1]} L${(a[0] + b[0]) / 2},${(a[1] + b[1]) / 2}`, stroke: "#d35400", "stroke-width": 4, "marker-end": "url(#wa)" });
            }
          }
        }
        for (const x of parts) {
          if (x.type !== "satin") continue;
          n++;
          const c = x.pts.reduce((s, q) => [s[0] + q[0] / x.pts.length, s[1] + q[1] / x.pts.length], [0, 0]);
          add("circle", { cx: c[0], cy: c[1], r: 17, fill: "#CC1219", stroke: "#fff", "stroke-width": 3 });
          const t = add("text", { x: c[0], y: c[1] + 8, "text-anchor": "middle", "font-family": "Courier, monospace", "font-weight": "bold", "font-size": 22, fill: "#fff" });
          t.textContent = String(n);
        }
        const [s0, e0] = [all[0], all[all.length - 1]];
        add("circle", { cx: s0[0], cy: s0[1], r: 13, fill: "#1b8a2e", stroke: "#fff", "stroke-width": 3 });
        add("rect", { x: e0[0] - 12, y: e0[1] - 12, width: 24, height: 24, fill: "#7b3fa0", stroke: "#fff", "stroke-width": 3 });
        for (const [q, txt, col, dx] of [[s0, "S", "#1b8a2e", 20], [e0, "E", "#7b3fa0", 20]]) {
          const t = add("text", { x: q[0] + dx, y: q[1] + 8, "font-family": "Courier, monospace", "font-weight": "bold", "font-size": 26, fill: col, stroke: "#fff", "stroke-width": 1 });
          t.textContent = txt;
        }
        document.body.appendChild(svg);
      }, [parts, r.left, r.top]);
      await wait(p, 300);
    },
    clip: kClip,
  },
  // gli errori: senza il taglio fra braccio e gamba un pezzo è rosso (col taglio proposto, giallo tratteggiato);
  // una linea di direzione che passa sopra un taglio è grigia
  "05-03-6-errori": {
    async do(p) {
      await letterK(p);
      await zoomK(p);
      await press(p, "k");
      await dragAt(p, kp([2, 5]), kp([2, 7.5]));
      await kDirections(p);
      await dragAt(p, kp([0, 6.6]), kp([3, 6]), "right");
      await wait(p, 1200);
    },
    clip: kClip,
  },
  // sistemati: la linea grigia cancellata (clic, Canc) e il taglio fra braccio e gamba tracciato
  "05-03-7-sistemato": {
    async do(p) {
      await letterK(p);
      await zoomK(p);
      await press(p, "k");
      await dragAt(p, kp([2, 5]), kp([2, 7.5]));
      await kDirections(p);
      await dragAt(p, kp([0, 6.6]), kp([3, 6]), "right");
      await wait(p, 600);
      await clickAt(p, 39.5, 53.5);
      await press(p, "Delete");
      await dragAt(p, kp([4, 7]), kp([6, 9]));
      await wait(p, 1200);
    },
    clip: kClip,
  },
  // 2.5 Righelli e guide (rev 2333, 2336): i passi
  "02-05-trascina": {
    async do(p) {
      await emptyDesign(p);
      await zoomHoop(p);
      const r = await canvasRect(p);
      // 0,5 mm sotto il centro del telaio: la guida si aggancia al centro, con la croce rosa
      const [, cy] = await px(p, 0, 50.5);
      const [cx] = await px(p, 50, 0);
      await p.mouse.move(cx - 120, r.top + 11);
      await p.mouse.down();
      await p.mouse.move(cx - 120, cy, { steps: 20 });
      await wait(p, 300);
      await badges(p, [[1, [cx - 120, r.top + 52]], [2, [cx - 220, cy - 34]]]);
      // il tasto resta premuto: la guida è ancora in mano, con la croce rosa sul centro del telaio
    },
    clip: canvasClip,
  },
  "02-05-menu": {
    async do(p) {
      await openMenu(p, 6);
      await p.locator("[role=menu] [role=menuitem]", { hasText: /^(Aggancia a|Snap to)/ }).first().hover();
      await wait(p, 500);
    },
    clip: (p) => clipOf(p, ["[role=menu]"], 10),
  },
  "02-05-aggancio": {
    async do(p) {
      await emptyDesign(p);
      await guides(p, [["y", 50], ["x", 30], ["x", 70]]);
      await zoomHoop(p);
      await press(p, "p");
      await clickAt(p, 15, 80);
      const [x, y] = await px(p, 30.8, 50.7);
      await p.mouse.move(x - 40, y + 40);
      await p.mouse.move(x, y, { steps: 8 });
      await wait(p, 400);
    },
    clip: canvasClip,
  },
  "02-05-esempio": {
    async do(p, lang) {
      await emptyDesign(p);
      await guides(p, [["y", 50], ["x", 20], ["x", 50], ["x", 80]]);
      for (const x of [20, 50, 80]) await circleAt(p, lang, x, 50, 10, "#1f4fa0");
      await zoomHoop(p);
    },
    clip: canvasClip,
  },
  // 2.2 e 2.5 (B96.1): la croce del cursore accesa, le guide tirate dai righelli e la croce rosa dell'aggancio,
  // in una schermata sola coi pallini numerati. La penna ha messo un punto sull'incrocio di due guide; il puntatore
  // si aggancia all'incrocio di altre due: la croce del cursore è rosa, e nel punto agganciato c'è la croce rosa
  // (più spessa), ingrandita nel riquadro.
  "02-05-croci": {
    async do(p) {
      await emptyDesign(p);
      await guides(p, [["y", 30], ["x", 20], ["y", 12], ["x", 45]]);
      await p.locator('[data-nova-anchor="c.cursorMode"]').click();
      await wait(p, 200);
      // il telaio grande: 1 mm = 8 px, l'angolo in alto a sinistra del telaio vicino ai righelli
      await run(p, `useStore.setState({ view: { ...s.view, scale: 8, ox: 60, oy: 40 } })`);
      await wait(p, 300);
      await press(p, "p");
      await clickAt(p, 20, 30);
      const [x, y] = await px(p, 45.4, 12.3);
      await p.mouse.move(x - 60, y + 50);
      await p.mouse.move(x, y, { steps: 8 });
      await wait(p, 400);
      const r = await canvasRect(p);
      const [gx] = await px(p, 20, 0);
      const [, gy] = await px(p, 0, 30);
      const [sx, sy] = await px(p, 45, 12);
      // il punto agganciato ingrandito 5 volte, in un riquadro sulla tela: la croce rosa è piccola
      const zoom = await p.screenshot({ clip: { x: sx - 24, y: sy - 24, width: 48, height: 48 } });
      await p.evaluate(([src, x, y, sx, sy]) => {
        const img = document.createElement("img");
        img.src = src;
        img.setAttribute("data-wiki-badge", "");
        Object.assign(img.style, { position: "fixed", left: `${x}px`, top: `${y}px`, width: "240px", height: "240px", imageRendering: "pixelated", border: "3px solid #CC1219", zIndex: 99998, pointerEvents: "none" });
        document.body.appendChild(img);
        const ring = document.createElement("div");
        ring.setAttribute("data-wiki-badge", "");
        Object.assign(ring.style, { position: "fixed", left: `${sx - 18}px`, top: `${sy - 18}px`, width: "30px", height: "30px", borderRadius: "18px", border: "3px solid #CC1219", zIndex: 99998, pointerEvents: "none" });
        document.body.appendChild(ring);
      }, ["data:image/png;base64," + zoom.toString("base64"), r.left + 620, r.top + 300, sx, sy]);
      await wait(p, 300);
      await badges(p, [
        [1, [gx + 40, r.top + 40]],
        [2, [gx - 30, gy + 110]],
        [3, [sx + 150, sy - 28]],
        [4, [r.left + 620, r.top + 300]],
      ]);
    },
    clip: async (p) => {
      const r = await canvasRect(p);
      return { x: r.left, y: r.top, width: 900, height: 560 };
    },
  },
  // 1.2 La riga fissa (rev 2338): due oggetti selezionati, il puntatore su «Sottrai»
  "01-02-riga-fissa": {
    async do(p, lang) {
      await demoDesign(p, lang);
      await run(p, `s.select([s.doc.objects[0].id, s.doc.objects[1].id])`);
      await wait(p, 300);
    },
    clip: (p) => clipOf(p, [".nova-fixed-bar > *"], 6),
  },
  // 8.2 S ed E esatti: un satin con S ed E messi a mano a metà dei binari, vista punti
  // S ed E sui capi della colonna: esatti entro 1 mm (#513, r-motore 647fdcf5)
  // 8.2 (B96.6): S ed E spostati su una colonna satin, due casi affiancati, con la strada del filo sopra la vista punti.
  // La strada è quella del piano del programma (provata sui punti, 30/12): da S i punti dritti sotto la colonna fino al
  // capo, poi la copertura; con E a metà, la copertura fino a E, sotto il resto fino all'altro capo, e indietro fino a E.
  "08-02-esatti": {
    async do(p) {
      await emptyDesign(p);
    },
    async save(p, path) {
      const lang = path.endsWith(".it.png") ? "it" : "en";
      const T = lang === "it"
        ? { a: "S spostato", b: "S ed E spostati", under: "sotto la colonna", toE: "cucendo fino a E", back: "cucendo, torna a E" }
        : { a: "S moved", b: "S and E moved", under: "under the column", toE: "sewing to E", back: "sewing back to E" };
      const PX = 7, cases = [
        // [titolo, S, E, frecce: [tipo, da y, a y, x, numero, scritta, lato della scritta]]
        [T.a, [50, 40], [50, 85], [["under", 40, 15, 50, 1, T.under, -1], ["sew", 15, 85, 57.5, 2, T.toE, 1]]],
        [T.b, [50, 40], [50, 65], [["under", 40, 15, 50, 1, T.under, -1], ["sew", 15, 65, 57.5, 2, T.toE, 1], ["under", 65, 85, 50, 3, T.under, 1], ["sew", 85, 65, 42.5, 4, T.back, -1]]],
      ];
      const parts = [];
      for (const [i, [title, s, e, arrows]] of cases.entries()) {
        await p.evaluate(async ([lang, s, e]) => {
          const { shape } = await import("/src/nova/satin-tools/fixtures.ts");
          const { defaultStitch } = await import("/src/lib/geometry.ts");
          const m = await import("/src/store.ts");
          m.useStore.getState().setDoc(m.emptyDoc());
          m.useStore.setState({ showGrid: false });
          const th = m.useStore.getState().ensureThread("#1f4fa0", lang === "it" ? "Blu" : "Blue");
          m.useStore.getState().addObjects([{ ...shape("c", [[[0, 0], [1, 0], [1, 1]]]), id: "c", name: lang === "it" ? "Colonna" : "Column", thread: th, start: s, end: e,
            stitch: { ...defaultStitch("satin"), width: 8 }, paths: [{ closed: false, nodes: [{ p: [50, 15] }, { p: [50, 85] }] }] }]);
        }, [lang, s, e]);
        await wait(p, 600);
        await waitPlan(p);
        // S ed E come li mostra «Partenza e arrivo» (8.2), senza la selezione e le sue maniglie
        await p.evaluate(async () => (await import("/src/nova/sequence/view.ts")).setOption("startEnd", true));
        await run(p, `s.setViewMode("stitch"); s.setTool("select"); s.select([])`);
        const r = await p.locator(".canvas-wrap").boundingBox();
        // la colonna (x 46–54, y 15–85 mm) al centro di un riquadro di 440 × 600 px
        const W = 440, H = 600, ox = 40 + W / 2 - 50 * PX, oy = 40 + 80 - 15 * PX;
        await run(p, `s.setView({ scale: a[0], ox: a[1], oy: a[2] })`, PX, ox, oy);
        await wait(p, 900);
        await p.evaluate(([title, arrows, PX, ox, oy, rx, ry]) => {
          document.querySelectorAll("[data-wiki-se]").forEach((n) => n.remove());
          const X = (x) => rx + ox + x * PX, Y = (y) => ry + oy + y * PX;
          const ns = "http://www.w3.org/2000/svg";
          const svg = document.createElementNS(ns, "svg");
          svg.setAttribute("data-wiki-se", "");
          Object.assign(svg.style, { position: "fixed", left: "0", top: "0", width: "100vw", height: "100vh", zIndex: 99999, pointerEvents: "none" });
          let html = `<defs><marker id="hu" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="#E8590C"/></marker>
            <marker id="hs" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4" markerHeight="4" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="#CC1219"/></marker></defs>`;
          html += `<text x="${X(50)}" y="${ry + 40 + 38}" text-anchor="middle" font-family="Liberation Sans, Arial, sans-serif" font-size="26" font-weight="bold" fill="#222">${title}</text>`;
          for (const [kind, y0, y1, x, n, label, side] of arrows) {
            const dir = Math.sign(y1 - y0), a = Y(y0) + dir * (kind === "under" ? 16 : 6), b = Y(y1) - dir * 8;
            const fill = kind === "under" ? "#E8590C" : "#CC1219";
            if (kind === "under") html += `<line x1="${X(x)}" y1="${a}" x2="${X(x)}" y2="${b}" stroke="${fill}" stroke-width="4" stroke-dasharray="10 6" marker-end="url(#hu)"/>`;
            else html += `<line x1="${X(x)}" y1="${a}" x2="${X(x)}" y2="${b}" stroke="${fill}" stroke-width="5" marker-end="url(#hs)"/>`;
            // la scritta fuori dalla colonna e dalle frecce, dal lato `side`
            const mid = (Y(y0) + Y(y1)) / 2, edge = side > 0 ? Math.max(X(54), X(x)) + 16 : Math.min(X(46), X(x)) - 16;
            const anchor = side > 0 ? "start" : "end", cx = edge + side * 14;
            html += `<circle cx="${cx}" cy="${mid - 8}" r="14" fill="${fill}"/>`;
            html += `<text x="${cx}" y="${mid - 2}" text-anchor="middle" font-family="Liberation Sans, Arial, sans-serif" font-size="18" font-weight="bold" fill="#fff">${n}</text>`;
            html += `<text x="${edge}" y="${mid + 26}" text-anchor="${anchor}" font-family="Liberation Sans, Arial, sans-serif" font-size="18" fill="${fill}">${label}</text>`;
          }
          svg.innerHTML = html;
          document.body.appendChild(svg);
        }, [title, arrows, PX, ox, oy, r.x, r.y]);
        await wait(p, 300);
        const part = path.replace(/\.png$/, `.${i}.tmp.png`);
        await p.screenshot({ path: part, clip: { x: r.x + 40, y: r.y + 40, width: W, height: H } });
        parts.push(part);
      }
      execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", parts[0], "-i", parts[1], "-filter_complex", "[0][1]hstack=inputs=2", path]);
      for (const f of parts) rmSync(f, { force: true });
    },
  },
  // 1.4 Import SVG come tracciati (rev 2342, 2347, 2350; #490 e #503 in claude/r-motore 476215c)
  "01-04-svg-tracciati": {
    async do(p, lang) {
      await svgFlower(p, lang);
    },
    clip: canvasClip,
  },
  "01-04-svg-proprieta": {
    async do(p, lang) {
      await svgFlower(p, lang);
      await run(p, `s.select([s.doc.objects.find((o) => o.name === "${"foglia"}").id])`);
      await wait(p, 300);
      // «Nessun punto (guida)», scelto, è sotto le schede del punto: il pannello scorre fino a lui
      await p.evaluate(() => document.querySelector("button.link.on")?.scrollIntoView({ block: "center" }));
      await badges(p, [[1, "button.link.on", "r", 60]]);
      await wait(p, 300);
    },
    clip: () => ({ x: 292, y: 134, width: 1628, height: 886 }),
  },
  "01-04-svg-ricamo": {
    async do(p, lang) {
      await svgFlower(p, lang);
      await run(p, `s.select([s.doc.objects.find((o) => o.name === "${"foglia"}").id])`);
      await wait(p, 300);
      await p.locator(".style-card", { hasText: /^Tatami$/ }).first().click();
      await waitPlan(p);
      await wait(p, 600);
    },
    clip: () => ({ x: 292, y: 134, width: 1628, height: 886 }),
  },
  // 4.11 Varietà Creator (B3, #502): i quattro passi
  "04-11-apri": {
    async do(p, lang) {
      await openCreator(p, /Varietà Creator|Variety Creator/);
      await creator(p).locator("summary", { hasText: L(lang, "Copia di una varietà NOVAstitch", "Copy of a NOVAstitch variety") }).click();
      await wait(p, 400);
    },
    clip: leftClip,
  },
  "04-11-disegna": {
    async do(p, lang) {
      await newVariety(p, lang);
      await badges(p, [[1, '[data-q-length="1"]', "r", 20], [2, "[data-q-shift]", "r", 40, -55], [3, "[data-q-sample]", "c"]]);
    },
    clip: leftClip,
  },
  "04-11-carving": {
    async do(p, lang) {
      await openCreator(p, /Varietà Creator|Variety Creator/);
      await qButton(p, L(lang, "Nuova per tatami", "New for tatami")).click();
      await wait(p, 400);
      await qButton(p, "Carving").click();
      await wait(p, 1200);
    },
    clip: leftClip,
  },
  "04-11-prova": {
    async do(p, lang) {
      await emptyDesign(p);
      await tatamiRect(p, lang, 25, 30, 50, 40);
      await zoomHoop(p);
      await newVariety(p, lang);
      await qStep(p, "try");
      await creator(p).locator("[data-q-apply]").click();
      await waitPlan(p);
      await run(p, `s.setViewMode("stitch")`);
      await p.evaluate(async () => {
        (await import("/src/lib/actions.ts")).fit("design");
        (await import("/src/components/menuModel.ts")).zoomBy(1.6);
      });
      await wait(p, 1200);
    },
    clip: leftAndCanvas,
  },
  "04-11-salva": {
    async do(p, lang) {
      await newVariety(p, lang);
      // una lunghezza di 0,8 mm: il controllo avvisa dei punti corti, si salva lo stesso
      await qNum(creator(p).locator('[data-q-length="1"] input'), 0.8);
      await qStep(p, "save");
      await qName(p, L(lang, "Mattoni corti", "Short bricks"));
      await wait(p, 400);
    },
    clip: leftClip,
  },
  "04-11-mie": {
    async do(p, lang) {
      await emptyDesign(p);
      await tatamiRect(p, lang, 25, 30, 50, 40);
      await newVariety(p, lang);
      await qStep(p, "save");
      await qName(p, L(lang, "Mattoni lunghi", "Long bricks"));
      await creator(p).locator("[data-q-save]").click();
      await wait(p, 800);
      await run(p, `s.select([s.doc.objects[0].id])`);
      await wait(p, 600);
      // la riga Varietà nuova (finestra «Scegli…», 12a4159e): la finestra aperta su «Mie», accanto al pannello
      await p.evaluate(() => document.querySelector("[data-q-variety]")?.scrollIntoView({ block: "center" }));
      await p.locator('[data-nova-anchor="n.list"]').click();
      await wait(p, 600);
      await p.locator('[data-q-shelf="mine"]').click();
      await wait(p, 800);
      await badges(p, [[1, '[data-nova-anchor="n.list"]', "r", 60], [2, "[data-q-create]", "r", 60]]);
    },
    clip: (p) => clipOf(p, [".side-panel.inspector", "[data-q-window]"], 0),
  },
  // 3.1 Oggetto ▸ Ripeti (B22): la finestra in modalità Corona, sopra un piccolo tatami
  "03-01-ripeti": {
    async do(p, lang) {
      await emptyDesign(p);
      await tatamiRect(p, lang, 40, 20, 12, 8);
      await wait(p, 400);
      await run(p, `s.setDialog("repeat")`);
      await wait(p, 600);
    },
    clip: (p) => clipOf(p, [".dialog"], 12),
  },
  // 1.3 La scheda Disegno (B22): Stima dei tempi e Informazioni sul disegno
  "01-03-scheda": {
    async do(p, lang) {
      await run(p, `s.select([]); useStore.setState({ inspectorTab: "design" })`);
      await wait(p, 400);
      for (const title of [L(lang, "Stima dei tempi", "Time estimates"), L(lang, "Informazioni sul disegno", "Design info")]) {
        const sec = p.locator(`.side-panel.inspector .section[data-section="${title}"]`);
        if (!(await sec.evaluate((e) => e.classList.contains("open")))) await sec.locator(".section-title").first().click();
        await wait(p, 300);
      }
      await p.evaluate((t) => document.querySelector(`.side-panel.inspector .section[data-section="${t}"]`)?.scrollIntoView({ block: "start" }), L(lang, "Stima dei tempi", "Time estimates"));
      await wait(p, 400);
    },
    clip: (p) => clipOf(p, [".side-panel.inspector"], 0),
  },
  // 1.2 Le lezioni (B22): il pannello Lezioni al passo 1 della lezione del programma
  "01-02-lezioni": {
    async do(p) {
      await emptyDesign(p);
      await p.evaluate(async () => (await import("/src/nova/core/openPanels.ts")).openPanel("g.lessons"));
      await wait(p, 500);
      await p.locator('[data-nova-anchor="g.start"]').first().click();
      await wait(p, 1200);
    },
    clip: leftAndCanvas,
  },
  // 1.5 Frame Creator (B3, #502): i quattro passi
  "01-05-apri": {
    async do(p, lang) {
      await openCreator(p, /Frame Creator/);
      await creator(p).locator("summary", { hasText: L(lang, "Copia di un telaio NOVAstitch", "Copy of a NOVAstitch hoop") }).click();
      await creator(p).locator('input[type="search"]').fill("Bernina");
      await wait(p, 500);
    },
    clip: leftClip,
  },
  "01-05-disegna": {
    async do(p, lang) {
      await newFrame(p, lang);
      await creator(p).locator("label", { hasText: L(lang, "Indica la misura esterna", "Give the outer size") }).locator("button, [role=switch], input").first().click();
      await wait(p, 500);
    },
    clip: leftClip,
  },
  "01-05-prova": {
    async do(p, lang) {
      await emptyDesign(p);
      // il telaio di prova (80 × 80) parte dall'angolo in alto a sinistra del disegno: il cerchio blu esce a destra
      await circleAt(p, lang, 72, 50, 14, "#1f4fa0");
      await circleAt(p, lang, 25, 25, 8, "#c8102e");
      await waitPlan(p);
      await zoomHoop(p);
      await newFrame(p, lang);
      await qStep(p, "try");
      await wait(p, 1200);
    },
    clip: leftAndCanvas,
  },
  "01-05-salva": {
    async do(p, lang) {
      await newFrame(p, lang);
      await qStep(p, "save");
      await qName(p, L(lang, "Quadrato 80 stondato", "Rounded square 80"));
    },
    clip: leftClip,
  },
  "01-05-angoli": {
    async do(p, lang) {
      await emptyDesign(p);
      await circleAt(p, lang, 50, 50, 15, "#1f4fa0");
      await tatamiRect(p, lang, 3, 3, 12, 12, "#c8102e"); // nell'angolo stondato (raggio 15 mm)
      await waitPlan(p);
      await newFrame(p, lang);
      await qStep(p, "try");
      await creator(p).locator("[data-q-use]").click();
      await waitPlan(p);
      await zoomHoop(p);
      await run(p, `s.select([])`);
      await p.locator(".side-panel button", { has: p.locator("svg.lucide-triangle-alert") }).first().click();
      await wait(p, 800);
    },
    clip: leftAndCanvas,
  },
  // 1.5 Esporta avvisa degli angoli stondati (#508, r-motore 3ab5e293; bacheca B9)
  "01-05-esporta": {
    async do(p, lang) {
      await emptyDesign(p);
      await circleAt(p, lang, 50, 50, 15, "#1f4fa0");
      await tatamiRect(p, lang, 3, 3, 12, 12, "#c8102e"); // nell'angolo stondato (raggio 15 mm)
      await tatamiRect(p, lang, 52, 3, 6, 6, "#c8102e"); // B99 secondo giro: un secondo pezzo rosso, i rasafili più di uno («1 trims»)
      await waitPlan(p);
      await newFrame(p, lang);
      await qStep(p, "try");
      await creator(p).locator("[data-q-use]").click();
      await waitPlan(p);
      await run(p, `s.select([]); s.setDialog("export")`);
      await wait(p, 1500);
    },
    // solo la colonna di destra in alto: i numeri e i controlli, con l'avviso degli angoli
    clip: async (p) => {
      const d = await clipOf(p, [".dialog"], 0);
      return { x: d.x + 336, y: d.y + 55, width: d.width - 336, height: 245 };
    },
  },
  // 13.1 Preferenze ▸ Assistito (niente chat: rev 2056)
  "13-01-preferenze": {
    async do(p) {
      await assistedTab(p);
    },
    clip: dialogClip,
  },
  // README 18: Ottimizza disegno, la scritta dopo, con il messaggio prima → dopo
  "readme-18-ottimizza": {
    dir: "readme",
    async do(p) {
      await grandHotel(p);
      await optimise(p);
    },
  },
  // README 20 (B86): la bandiera ottimizzata, il messaggio prima → dopo e De-ottimizza
  "readme-20-ottimizzata": {
    dir: "readme",
    async do(p) {
      await openFlag(p);
      await optimise(p);
    },
  },
  // README 21 (B91): la finestra Varietà su un tatami, con i riquadri delle varietà cucite e il disegno accanto
  "readme-21-varieta": {
    dir: "readme",
    async do(p, lang) {
      await emptyDesign(p);
      await tatamiRect(p, lang, 25, 30, 50, 40);
      await run(p, `s.select([s.doc.objects[0].id])`);
      await wait(p, 600);
      await p.evaluate(() => document.querySelector("[data-q-variety]")?.scrollIntoView({ block: "center" }));
      await p.locator('[data-nova-anchor="n.list"]').click();
      await wait(p, 800);
      // la famiglia Geometrie: disegni che si leggono anche piccoli, dal telefono
      await p.locator("[data-q-shelf]", { hasText: /^(Geometrie|Geometric)/ }).first().click();
      await wait(p, 1500);
    },
    clip: (p) => clipOf(p, ["[data-q-window]"], 0),
  },
  // README 19: Assistito, la scheda delle Preferenze
  "readme-19-assistito": {
    dir: "readme",
    async do(p) {
      await assistedTab(p);
    },
    clip: dialogClip,
  },
};

// 5.3 (B96.2): le sette foto della «k» in tre strisce (1–3, 4–5, 6–7), col numero del passo sopra ognuna. Le foto
// sole si fanno prima (node scripts/wiki/shots.mjs 05-03-) e, fatte le strisce, si tolgono.
for (const [k, parts] of [["a", ["1-forma", "2-tagli", "3-direzioni"]], ["b", ["4-punti", "5-cucitura"]], ["c", ["6-errori", "7-sistemato"]]]) {
  SHOTS[`05-03-serie-${k}`] = {
    async do() {},
    async save(p, path) {
      const lang = path.endsWith(".it.png") ? "it" : "en";
      const cells = parts.map((n) => `<div style="display:flex;flex-direction:column;align-items:center;gap:6px"><b>${n.split("-")[0]}</b><img style="border:1px solid #bbb" src="data:image/png;base64,${readFileSync(join(OUT, `05-03-${n}.${lang}.png`)).toString("base64")}"></div>`).join("");
      await p.goto("about:blank");
      await p.setContent(`<html><body style="margin:0;background:#fff"><div id="f" style="display:inline-flex;gap:20px;padding:10px;font:bold 40px Courier, monospace;color:#CC1219">${cells}</div></body></html>`);
      await wait(p, 300);
      await p.locator("#f").screenshot({ path });
      if (lang === "en") for (const n of parts) for (const l of ["it", "en"]) rmSync(join(OUT, `05-03-${n}.${l}.png`), { force: true });
    },
  };
}

// ---------------------------------------------------------------- giro

const want = process.argv.slice(2);
const names = Object.keys(SHOTS).filter((n) => !want.length || want.some((w) => n.startsWith(w)));
const browser = await chromium.launch();
let failed = 0;
for (const name of names) {
  for (const [lang, locale] of Object.entries(LANGS)) {
    if (SHOTS[name].langs && !SHOTS[name].langs.includes(lang)) continue;
    const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, locale });
    const p = await ctx.newPage();
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(URL, { waitUntil: "networkidle" });
    await waitPlan(p);
    await wait(p, 800);
    try {
      await SHOTS[name].do(p, lang);
      await waitPlan(p);
      await wait(p, 800);
      const path = join(SHOTS[name].dir === "readme" ? README_OUT : OUT, `${name}.${lang}.png`);
      if (SHOTS[name].save) await SHOTS[name].save(p, path);
      else await p.screenshot({ path, clip: SHOTS[name].clip ? await SHOTS[name].clip(p) : undefined });
    } catch (e) {
      errors.push(e.message.split("\n")[0]);
      failed++;
    }
    console.log(`${name}.${lang}: ${errors.length ? errors.join(" | ") : "ok"}`);
    await ctx.close();
  }
}
await browser.close();
if (failed) {
  console.error(`${failed} schermate non fatte`);
  process.exit(1);
}
