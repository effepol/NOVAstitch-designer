// NOVAstitch Designer, modulo w: le schermate della wiki e del manuale.
// Sul modello di docs/tools/screenshots.mjs (che non cambia): l'interfaccia di
// sviluppo in Chromium con Playwright, una schermata per voce di SHOTS, in
// italiano e in inglese, salvata come docs/wiki/images/<nome>.<it|en>.png.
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

import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const OUT = join(ROOT, "docs", "wiki", "images");
const URL = process.env.URL || "http://localhost:1420";
const W = 1920, H = 1080;
const LANGS = { it: "it-IT", en: "en-US" };

mkdirSync(OUT, { recursive: true });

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

// ---------------------------------------------------------------- le schermate
// Ogni voce: do(p, lang) prepara la schermata; clip(p) il ritaglio (niente: la finestra intera).

const SHOTS = {
  // 1.2 L'area di lavoro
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
      const clip = SHOTS[name].clip ? await SHOTS[name].clip(p) : undefined;
      await p.screenshot({ path: join(OUT, `${name}.${lang}.png`), clip });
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
