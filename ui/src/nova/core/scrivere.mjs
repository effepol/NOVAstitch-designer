// Modulo q (B69): scrivere una scritta sull'interfaccia vera (Chromium, Playwright), col motore vero.
//
// Uso (dalla radice del repository; prima: npm run wasm):
//   node ui/src/nova/core/scrivere.mjs [--tempi]
// --tempi: solo i tempi per tasto (NOVA_REPO: un'altra copia del programma, per il confronto prima/dopo).
// NOVA_FONT_KEY: il font (di serie quello del programma). Le foto vanno in NOVA_Q_DIR, o in <tmp>/nova-q-scrivere.

import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const REPO = process.env.NOVA_REPO ? path.resolve(process.env.NOVA_REPO) : path.resolve(here, "../../../..");
const UI = path.join(REPO, "ui");
const OUT = process.env.NOVA_Q_DIR ? path.resolve(process.env.NOVA_Q_DIR) : path.join(tmpdir(), "nova-q-scrivere");
const TIMES = process.argv.includes("--tempi");
const FONT = process.env.NOVA_FONT_KEY ?? "dc90c4fb-6eaf-4ec6-af77-1c95f31dfea8"; // Base (module w, B48)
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
page.setDefaultTimeout(30000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("dialog", (d) => d.accept());
// the longest wait, shorter here: 6 s instead of 30
await page.route("**/src/nova/core/writing.ts*", async (route) => {
  const r = await route.fetch();
  await route.fulfill({ response: r, body: (await r.text()).replace("WRITE_LIMIT = 3e4", "WRITE_LIMIT = 6e3").replace("WRITE_LIMIT = 30000", "WRITE_LIMIT = 6000").replace("export const WRITE_PAUSE = 400", "export let WRITE_PAUSE = 400;\nwindow.__pause = (ms) => void (WRITE_PAUSE = ms)") });
});
const field = page.locator(".text-editor textarea");
const state = () => page.evaluate(() => window.__look());
const settled = () => page.waitForFunction(() => { const x = window.__look(); return !x.drafts && !x.planning && x.own; });
const start = async () => {
  await page.evaluate(async (font) => {
    const ops = await import("/src/lib/textOps.ts");
    const s = window.__store.getState();
    s.setDialog(null);
    s.set({ doc: { ...s.doc, objects: [] }, past: [], future: [], selection: [], editingText: null });
    const g = await ops.createTextAt([s.doc.hoop.width / 2, s.doc.hoop.height / 2], "A", { font, size: 12, align: "center" });
    window.__group = g;
    window.__store.getState().set({ editingText: g });
  }, FONT);
  await field.waitFor();
  await page.waitForTimeout(100);
};

try {
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForSelector(".menu-btn", { timeout: 60000 });
  await page.waitForTimeout(1500);
  await page.evaluate(async () => {
    const { useStore } = await import("/src/store.ts");
    const { engine } = await import("/src/engine/client.ts");
    const w = await import("/src/nova/core/writing.ts").catch(() => null);
    const st = await import("/src/store.ts");
    window.__store = useStore;
    window.__plans = 0;
    const plan = engine.plan.bind(engine);
    engine.plan = (doc) => (window.__plans++, plan(doc));
    window.__look = () => {
      const s = useStore.getState();
      const own = st.planOf.get(s.doc) === s.plan;
      const d = w ? w.currentDrafts() : [];
      return { drafts: d.length, open: d.filter((x) => !x.settled).length, shapes: d[0]?.shapes?.length ?? 0, spec: d[0]?.spec.content ?? null, planning: s.planning, own, text: s.doc.objects.find((o) => o.text)?.text.content ?? null, objects: s.doc.objects.length, plans: window.__plans, past: s.past.length };
    };
  });
  if (TIMES) {
    // each key: from the key to the frame that shows its letter; and the longest stop of the window while writing
    await page.evaluate(() => {
      window.__keys = [];
      window.__stops = [];
      new PerformanceObserver((l) => window.__stops.push(...l.getEntries().map((e) => e.duration))).observe({ entryTypes: ["longtask"] });
      document.addEventListener("input", (e) => {
        const k = { t: performance.now(), v: e.target.value, seen: 0 };
        window.__keys.push(k);
        const look = () => {
          const x = window.__look();
          const shown = x.drafts ? x.spec?.length >= k.v.length && x.shapes > 0 : x.own && !x.planning && (x.text?.length ?? 0) >= k.v.length;
          if (shown) k.seen = performance.now() - k.t;
          else if (performance.now() - k.t < 8000) requestAnimationFrame(look);
        };
        requestAnimationFrame(look);
      }, true);
    });
    const words = "Maria e Giovanni insieme oggi ";
    for (const [name, text] of [["8 lettere", "Giovanna"], ["30 lettere", words.trim() + "!"], ["tre righe da 30", [words, words, words].map((x) => x.trim() + "!").join("\n")]]) {
      await start();
      // an empty field shows nothing and computes nothing: nothing to wait for
      await field.fill(text.slice(0, -8));
      if (text.length > 8) await settled();
      await page.evaluate(() => ((window.__keys = []), (window.__stops = [])));
      await field.press("End");
      await page.keyboard.press("Control+End");
      await page.keyboard.type(text.slice(-8), { delay: 150 });
      await page.waitForTimeout(300);
      await settled();
      const r = await page.evaluate(() => ({ seen: window.__keys.map((k) => Math.round(k.seen)), stops: window.__stops.map(Math.round), plans: window.__plans }));
      const s = [...r.seen].sort((a, b) => a - b);
      console.log(`${name}: la lettera si vede dopo ${s[s.length >> 1]} ms (la più lenta ${s.at(-1)}; tasti ${s.length}); finestra ferma al massimo ${Math.max(0, ...r.stops)} ms, in tutto ${r.stops.reduce((a, b) => a + b, 0)} ms`);
    }
  } else {
    await start();
    await settled();
    const a = await state();
    // every frame from here on: a plan that is not of the design as it is must have the shapes over it
    await page.evaluate(() => {
      window.__bad = [];
      window.__watch = true;
      const f = () => {
        const x = window.__look();
        if (!x.drafts && !x.own) window.__bad.push(x);
        if (window.__watch) requestAnimationFrame(f);
      };
      requestAnimationFrame(f);
    });
    await page.keyboard.press("Control+A");
    await page.keyboard.type("Benvenuti", { delay: 60 });
    await page.waitForTimeout(80);
    const b = await state();
    check(b.text === "A" && b.plans === a.plans && b.open === 1 && b.shapes >= 9 && b.spec === "Benvenuti", `mentre si scrive: il disegno e il motore fermi, le forme di «Benvenuti» (${JSON.stringify(b)})`);
    await page.screenshot({ path: path.join(OUT, "1-mentre.png") });
    await settled();
    const c = await state();
    check(c.text === "Benvenuti" && c.plans === a.plans + 1, `dopo la pausa: nel disegno, un solo calcolo (${c.plans - a.plans})`);
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(OUT, "2-dopo.png") });

    // while writing nothing of the lettering of before is left on screen: from two different ones, the same picture
    const area = { x: 330, y: 200, width: 960, height: 288 };
    for (const mode of ["vector", "stitch", "realistic"]) {
      const pics = [];
      for (const from of ["A", "Mondo"]) {
        await page.keyboard.press("Control+A");
        await page.keyboard.type(from);
        await settled();
        await page.evaluate((m) => window.__store.getState().setViewMode(m), mode);
        await page.waitForTimeout(400);
        // a pause as long as the photo needs, on a slow computer too
        await page.evaluate(() => window.__pause(60000));
        await page.keyboard.press("Control+A");
        await page.keyboard.type("Benvenuti");
        await page.waitForTimeout(150);
        pics.push(await page.screenshot({ clip: area }));
        const x = await state();
        check(x.open === 1 && x.text === from, `${mode}: la foto è di mentre si scrive`);
        if (from === "A") await page.screenshot({ path: path.join(OUT, `mentre-${mode}.png`) });
        await page.evaluate(async () => {
          window.__pause(400);
          await (await import("/src/lib/textOps.ts")).finishWriting();
        });
        await settled();
        if (from === "A") {
          await page.waitForTimeout(300);
          await page.screenshot({ path: path.join(OUT, `dopo-${mode}.png`) });
        }
      }
      check(pics[0].equals(pics[1]), `${mode}: niente della scritta di prima resta sullo schermo`);
    }

    // save in the middle: the last key is in the file
    await page.keyboard.type(" a tutti", { delay: 40 });
    const saved = await page.evaluate(async () => {
      const act = await import("/src/lib/actions.ts");
      const p = await import("/src/nova/core/project.ts").catch(() => null);
      let text = null;
      const fmt = p?.projectFormat?.();
      const real = fmt?.save;
      if (fmt) fmt.save = async (doc) => ((text = doc.objects.find((o) => o.text)?.text.content), "x.nsd");
      const ok = await act.saveDocument();
      if (fmt) fmt.save = real;
      return { ok, text };
    });
    check(saved.ok && saved.text === "Benvenuti a tutti", `salvato a metà: nel file c'è tutto (${JSON.stringify(saved)})`);

    // (an Undo shows the stitches of before until the engine answers, as for every object: not watched)
    const bad1 = await page.evaluate(() => window.__bad.splice(0));
    // Esc in the middle: finished at once; Undo takes the whole session back
    await page.keyboard.type("!", { delay: 40 });
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => window.__look().text === "Benvenuti a tutti!", undefined, { timeout: 5000 });
    await settled();
    await page.keyboard.press("Control+z");
    check((await state()).text === "A", `Annulla: la scritta com'era prima (${(await state()).text})`);
    await page.keyboard.press("Control+y");
    check((await state()).text === "Benvenuti a tutti!", "Ripeti: di nuovo tutta");
    await settled();

    // Undo in the middle of an edit: finished first, then undone; Redo brings it back
    await page.evaluate(async () => {
      const ops = await import("/src/lib/textOps.ts");
      window.__store.getState().checkpoint();
      void ops.updateText(window.__group, { content: "Ciao" }, true);
      window.__store.getState().undo();
    });
    await page.waitForTimeout(1500);
    const u = await state();
    await page.evaluate(() => window.__store.getState().redo());
    check(u.text === "Benvenuti a tutti!" && (await state()).text === "Ciao", `Annulla a metà: prima finita, poi annullata; Ripeti la riporta (${u.text} → ${(await state()).text})`);
    await settled();

    // a press on the lettering in the middle: it finishes, then the press selects and drags it (first without an edit:
    // the same press, for the comparison)
    const drag = async (edit) => {
      const at = await page.evaluate(async (edit) => {
        const ops = await import("/src/lib/textOps.ts");
        const { objectOutline } = await import("/src/lib/geometry.ts");
        const s = window.__store.getState();
        const o = s.doc.objects.find((x) => x.stitch.type === "satin");
        // a point inside the first column
        const g = document.createElement("canvas").getContext("2d");
        const ps = o.paths.flatMap((q) => q.nodes.map((n) => n.p));
        const out = objectOutline(o);
        let p = ps[0];
        find: for (const a of ps) for (const b of ps) {
          const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
          if (g.isPointInPath(out, m[0], m[1], "evenodd")) { p = m; break find; }
        }
        const c = [...document.querySelectorAll("canvas")].at(-1).getBoundingClientRect();
        window.__x0 = ops.textSpec(window.__group).anchor[0];
        if (edit) {
          s.checkpoint();
          void ops.updateText(window.__group, { colorSort: "off", rowSpacing: 1, wordSpacing: 0.5 }, true);
        }
        return { x: c.left + s.view.ox + p[0] * s.view.scale, y: c.top + s.view.oy + p[1] * s.view.scale };
      }, edit);
      await page.mouse.move(at.x, at.y);
      await page.mouse.down();
      await page.waitForTimeout(700);
      for (let i = 1; i <= 10; i++) await page.mouse.move(at.x + i * 8, at.y);
      await page.mouse.up();
      await page.waitForTimeout(100);
      await settled();
      return page.evaluate(async () => {
        const x = (await import("/src/lib/textOps.ts")).textSpec(window.__group);
        return { dx: Math.round((x.anchor[0] - window.__x0) * 100) / 100, word: x.wordSpacing };
      });
    };
    const plain = await drag(false);
    const mid = await drag(true);
    check(plain.dx > 1 && Math.abs(mid.dx - plain.dx) < 0.3 && mid.word === 0.5, `trascinata a metà: prima finita, poi spostata come senza modifica (${JSON.stringify([plain, mid])})`);
    await page.evaluate(() => (window.__bad = []));

    // asked right after an edit, the design not having it yet: done on the lettering finished (review of module 0)
    const texts = () => page.evaluate(() => [...new Map(window.__store.getState().doc.objects.map((o) => [o.text?.group ?? "", o.text?.content ?? null])).values()]);
    const edit = (content) => page.evaluate(async (content) => {
      const ops = await import("/src/lib/textOps.ts");
      document.activeElement?.blur();
      const s = window.__store.getState();
      s.set({ doc: { ...s.doc, objects: s.doc.objects.filter((o) => o.text?.group === window.__group) } });
      ops.selectGroup(window.__group);
      s.checkpoint();
      void ops.updateText(window.__group, { content }, true);
    }, content);
    const after = async (n) => {
      await page.waitForFunction((n) => new Set(window.__store.getState().doc.objects.map((o) => o.text?.group)).size === n && !window.__look().open, n, { timeout: 8000 }).catch(() => {});
      return JSON.stringify(await texts());
    };
    await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
    await edit("Uno");
    await page.keyboard.press("Control+d");
    const dup = await after(2);
    check(dup === '["Uno","Uno"]', `Duplica subito dopo: ${dup}`);
    await edit("Due");
    await page.keyboard.press("Control+c");
    await page.keyboard.press("Control+v");
    const cp = await after(2);
    check(cp === '["Due","Due"]', `Copia e Incolla subito dopo: ${cp}`);
    // the system refuses to write after the wait: Paste in this window works all the same
    await page.evaluate(() => (navigator.clipboard.writeText = () => Promise.reject(new Error("no"))));
    await edit("Tre");
    await page.keyboard.press("Control+c");
    await page.keyboard.press("Control+v");
    const cr = await after(2);
    check(cr === '["Tre","Tre"]', `Copia e Incolla, appunti rifiutati: ${cr}`);
    await edit("Quattro");
    await page.keyboard.press("Control+x");
    await page.waitForFunction(() => !window.__store.getState().doc.objects.length, undefined, { timeout: 8000 }).catch(() => {});
    const gone = (await texts()).length;
    await page.keyboard.press("Control+v");
    const ct = await after(1);
    check(gone === 0 && ct === '["Quattro"]', `Taglia e Incolla: ${gone}, ${ct}`);
    await page.evaluate(() => (window.__group = window.__store.getState().doc.objects[0].text.group));
    await edit("Cinque");
    const five = await page.evaluate(() => window.__store.getState().doc.objects.length);
    await page.getByRole("button", { name: "Converti in forme" }).click();
    await page.waitForFunction(() => window.__store.getState().doc.objects.every((o) => !o.text), undefined, { timeout: 8000 }).catch(() => {});
    const conv = await page.evaluate(() => { const s = window.__store.getState(); return { n: s.doc.objects.length, text: s.doc.objects.some((o) => o.text) }; });
    await page.evaluate(async () => {
      const ops = await import("/src/lib/textOps.ts");
      const s = window.__store.getState();
      s.set({ doc: { ...s.doc, objects: [] } });
      window.__group = await ops.createTextAt([50, 50], "Cinque", { size: 12, align: "center" });
    });
    const plainN = await page.evaluate(() => window.__store.getState().doc.objects.length);
    check(!conv.text && conv.n === plainN && conv.n !== five, `Converti in forme subito dopo: ${conv.n} pezzi, come «Cinque» (${plainN})`);
    await settled();
    await page.evaluate(() => (window.__bad = []));

    // size with a slider kept moving: shapes only
    const p0 = (await state()).plans;
    await page.evaluate(async () => {
      const ops = await import("/src/lib/textOps.ts");
      window.__store.getState().checkpoint();
      for (let i = 0; i < 12; i++) {
        void ops.updateText(window.__group, { arc: i * 8, size: 13 + i / 4 }, true);
        await new Promise((r) => setTimeout(r, 50));
      }
    });
    const sl = await state();
    check(sl.plans === p0 && sl.open === 1, "cursore trascinato: solo le forme");
    await page.screenshot({ path: path.join(OUT, "3-arco-mentre.png") });
    await settled();
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(OUT, "4-arco-dopo.png") });

    const bad = [...bad1, ...(await page.evaluate(() => ((window.__watch = false), window.__bad)))];
    check(!bad.length, `nessun fotogramma con i punti vecchi di una scritta nuova (${bad.length}: ${JSON.stringify(bad.slice(0, 2))})`);

    // one that can't be finished: told once, then New, the font and Undo are the way out (review of module 0)
    await page.evaluate(async () => {
      const ops = await import("/src/lib/textOps.ts");
      const { registerTextPass } = await import("/src/nova/core/textPasses.ts");
      window.__free = registerTextPass({ id: "q.hung", module: "q", pass: (spec, objects) => (spec.content.startsWith("Mai") ? new Promise(() => {}) : objects) });
      document.activeElement?.blur();
      window.__was = window.__store.getState().doc.objects.length;
      ops.selectGroup(window.__group);
      window.__store.getState().checkpoint();
      void ops.updateText(window.__group, { content: "Mai" }, true);
    });
    const newDesign = async () => {
      await page.locator(".menu-btn", { hasText: "File" }).click();
      await page.locator('.menu-item', { hasText: "Nuovo disegno" }).click({ timeout: 3000 });
    };
    // held, told, and not done
    await page.keyboard.press("Control+d");
    await page.waitForFunction(() => document.body.innerText.includes("non è pronta"), undefined, { timeout: 8000 });
    await page.keyboard.press("Control+z");
    const un = await state();
    check(un.drafts === 0 && un.text !== "Mai", `non si finisce: avviso, poi Annulla toglie la modifica (${un.text})`);
    await page.evaluate(async () => {
      const ops = await import("/src/lib/textOps.ts");
      ops.selectGroup(window.__group);
      window.__store.getState().checkpoint();
      void ops.updateText(window.__group, { content: "Mai" }, true);
      await ops.finishWriting();
    });
    await newDesign();
    await page.waitForFunction(() => !window.__store.getState().doc.objects.length, undefined, { timeout: 4000 }).catch(() => {});
    const nw = await state();
    check(nw.objects === 0 && nw.drafts === 0, `non si finisce: «Nuovo» parte lo stesso (${nw.objects} oggetti)`);
    await page.evaluate(async () => {
      window.__free();
      const ops = await import("/src/lib/textOps.ts");
      window.__group = await ops.createTextAt([50, 50], "Ciao", { size: 12 });
    });
    await settled();

    // closed in the middle: the edit is in the autosave, and finished at the next start
    await page.evaluate(async () => {
      const ops = await import("/src/lib/textOps.ts");
      (await import("/src/store.ts")).flushAutosave();
      void ops.updateText(window.__group, { content: "Fine" }, true);
    });
    await page.reload();
    await page.waitForSelector(".menu-btn", { timeout: 60000 });
    const back = await page.waitForFunction(async () => {
      const { useStore } = await import("/src/store.ts");
      return useStore.getState().doc.objects.find((o) => o.text)?.text.content === "Fine";
    }, undefined, { timeout: 20000 }).then(() => true, () => false);
    check(back, "chiuso a metà: alla riapertura la modifica è finita");
  }
  check(!errors.length, `nessun errore nella pagina (${errors.slice(0, 3).join(" | ")})`);
} catch (e) {
  check(false, String(e).slice(0, 600));
  await page.screenshot({ path: path.join(OUT, "errore.png") }).catch(() => {});
} finally {
  await browser.close();
  await server.close();
}
process.exit(failed ? 1 : 0);
