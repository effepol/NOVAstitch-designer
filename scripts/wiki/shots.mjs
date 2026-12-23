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
// Ogni schermata parte da un profilo nuovo del browser: il disegno d'esempio,
// le impostazioni predefinite, tema chiaro, la lingua dal browser (it-IT, en-US).
// Quando l'interfaccia cambia si rifanno tutte con lo stesso comando.

import { mkdirSync, rmSync, writeFileSync } from "node:fs";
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

// ---------------------------------------------------------------- le schermate
// Ogni voce: do(p, lang) prepara la schermata; clip(p) il ritaglio (niente: la finestra intera);
// save(p, path) al posto della schermata, per la scheda di lavoro (PDF reso in PNG da pdftoppm).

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
    async do(p) {
      await run(p, `s.setTool("select"); s.select([s.doc.objects[0].id])`);
      await press(p, "g");
      await dragAt(p, [50, 14], [50, 70]);
      await waitPlan(p);
      await look(p, "realistic");
    },
    clip: canvasClip,
  },
  // 9 Scritte: «NOVAstitch» ad arco, vista realistica
  "readme-09-scritte": {
    dir: "readme",
    async do(p) {
      await emptyDesign(p);
      await press(p, "t");
      await clickAt(p, 50, 60);
      await wait(p, 500);
      await p.keyboard.press("Control+a");
      await p.keyboard.type("NOVAstitch");
      await p.keyboard.press("Escape");
      await wait(p, 800);
      await p.evaluate(async () => {
        const { useStore } = await import("/src/store.ts");
        const { updateText } = await import("/src/lib/textOps.ts");
        const g = useStore.getState().doc.objects.find((o) => o.text)?.text?.group;
        if (g) await updateText(g, { arc: 120, size: 11 });
      });
      await waitPlan(p);
      await look(p, "realistic");
      await press(p, "Minus");
    },
    clip: canvasClip,
  },
  // 10 Digitalizza un'immagine: la finestra con l'icona del programma
  "readme-10-digitalizza": {
    dir: "readme",
    async do(p) {
      await p.evaluate(async () => {
        const bytes = new Uint8Array(await (await fetch("/icon.png")).arrayBuffer());
        const { pending } = await import("/src/lib/actions.ts");
        pending.image = { name: "logo.png", bytes };
        const { useStore } = await import("/src/store.ts");
        useStore.getState().setDialog("digitize");
      });
      await wait(p, 6000);
    },
    clip: (p) => clipOf(p, [".dialog"]),
  },
  // 11 Partenze e arrivi: il disegno d'esempio con un oggetto selezionato, S/E sulla tela e la Sequenza
  "readme-11-sequenza": {
    dir: "readme",
    async do(p) {
      await run(p, `s.setTool("select"); s.select([s.doc.objects[3].id])`);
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
    async do() {},
    async save(p, path) {
      const b64 = await p.evaluate(async () => {
        const { exportSheet } = await import("/src/nova/worksheet/export.ts");
        const { appIo } = await import("/src/nova/worksheet/export.ts");
        let out = null;
        await exportSheet({ fileName: "badge.dst" }, { ...appIo, saveAs: async (_n, bytes) => ((out = bytes), "badge.pdf"), toast() {} });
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
        [3, [700, 86]],
        [4, [26, 880]],
        [5, [168, 820]],
        [6, ".canvas-wrap", "in"],
        [7, ".viewmodes", "l"],
        [8, ".side-panel.inspector", "tr", -25, 6],
        [9, [1370, 1038]],
        [10, [1760, 1054]],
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
    async do(p) {
      await p.evaluate(async () => {
        const m = await import("/src/nova/needle-path/state.ts");
        await m.setNeedlePathSetting("enabled", true);
        await m.setNeedlePathSetting("dots", true);
      });
      await run(p, `s.setViewMode("stitch")`);
      await p.evaluate(async () => (await import("/src/lib/actions.ts")).fit(6));
      await wait(p, 500);
    },
    // la parte centrale della tela: le cime e il sole
    clip: async (p) => {
      const b = await p.locator(".canvas-wrap").boundingBox();
      return { x: Math.round(b.x + b.width / 2 - 500), y: Math.round(b.y + b.height / 2 - 340), width: 1000, height: 560 };
    },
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
  // 3.8 La finestra Digitalizza automaticamente un'immagine con l'icona del programma
  "03-08-digitalizza": {
    async do(p) {
      await p.evaluate(async () => {
        const bytes = new Uint8Array(await (await fetch("/icon.png")).arrayBuffer());
        const { pending } = await import("/src/lib/actions.ts");
        pending.image = { name: "logo.png", bytes };
        const { useStore } = await import("/src/store.ts");
        useStore.getState().setDialog("digitize");
      });
      // l'anteprima si calcola dopo un attimo
      await wait(p, 6000);
    },
    clip: (p) => clipOf(p, [".dialog"]),
  },
  // 4.1 Il pannello Proprietà di un riempimento del disegno d'esempio
  "04-01-proprieta": {
    async do(p) {
      await run(p, `const o = s.doc.objects[3]; s.setTool("select"); s.select([o.id])`);
      await wait(p, 600);
    },
    clip: (p) => clipOf(p, [".side-panel.inspector"], 0),
  },
};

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
