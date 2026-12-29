// NOVAstitch (module p, board P21, P29, P30): «Inclina il font».
// in.1 the letters as module u's inclina.py slants them (nine made-up letters, the points of each side and rung within
//      0.001 mm), and the same letters to look at: the «S», with the thickness changed
// in.2 a standing stem keeps its thickness and the height of its cut; the font upright is not changed
// in.3 the name proposed without «NOVA»; the reference outline slanted
// in.4 each letter sewn by the engine: the share of its shape without thread
// in.5 «Fai il font inclinato»: a new font in FONT, opened, the upright one's folder untouched, the list and the red box
//      of the serifs; a name already in FONT is refused; unsaved changes are not lost; a letter the engine cannot sew stays
//      in the list, «not checked»; the upright font's own LICENSE goes with the slanted one (#716); a medallion, known by
//      the upright font's id (V110), keeps its distances when slanted

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { check, done } from "../core/testkit";
import { setLanguage } from "../core/i18n";
import type { DesignObject } from "../../types";
import prova from "./inclina-prova.json";
import { colonna, type InclinaReport, inclinaFont, inclinaName, inclinaObjects, inclinaPathD, spessore } from "./inclina";
import { bareShare, sewnCheck } from "./inclinaCover";
import type { FontEngine } from "./engine";
import { memStore, satin, wasmEngine, wireAppEngine } from "./fontkit";
import { emptyGlyph, newFont, type FontProject } from "./model";
import { changeFont, goTappa, inclineFont, openSaved, saveCurrent, session, setFontStore, startFont } from "./session";
import { MEDALLION_ID } from "./spacing";
import { WORK_FILE } from "./workFile";
import { FontCreatorPanel } from "./FontCreatorPanel";

(async () => {
  setLanguage("it");
  const K = Math.tan((12 * Math.PI) / 180);

  // --- in.1
  const P = prova as unknown as { letters: { name: string; objects: DesignObject[]; expect: number[][][][]; thickness: number | null }[] };
  let worst = 0, shape = true;
  const looked: string[] = [];
  for (const l of P.letters) {
    const r = inclinaObjects(l.objects, K);
    if (r.objects.length !== l.expect.length) shape = false;
    r.objects.forEach((o, i) => {
      if (o.paths.length !== l.expect[i].length) shape = false;
      o.paths.forEach((s, j) => {
        if (s.nodes.length !== l.expect[i][j]?.length) return void (shape = false);
        s.nodes.forEach((n, k) => (worst = Math.max(worst, Math.abs(n.p[0] - l.expect[i][j][k][0]), Math.abs(n.p[1] - l.expect[i][j][k][1]))));
      });
    });
    const th = r.look.find((x) => x.kind === "thickness");
    if (th && th.kind === "thickness" && l.thickness !== null && Math.abs(th.mm - l.thickness) < 0.006) looked.push(l.name);
    else if (th || l.thickness !== null) looked.push(`${l.name}?`);
  }
  check(shape && worst < 1e-3, `in.1 nine made-up letters as inclina.py slants them (largest difference ${worst.toExponential(1)} mm)`);
  check(looked.join() === "S", `in.1 the letters to look at, as inclina.py: ${looked.join(" ")}`);

  // --- in.2
  const stem = satin("s", 0, 0, 0, -10, 2);
  stem.paths = stem.paths.map((p) => {
    const [a, b] = [p.nodes[0].p, p.nodes[1].p];
    return { ...p, nodes: Array.from({ length: 21 }, (_, i) => ({ p: [a[0] + ((b[0] - a[0]) * i) / 20, a[1] + ((b[1] - a[1]) * i) / 20] as [number, number] })) };
  });
  const A = stem.paths[0].nodes.map((n) => n.p), B = stem.paths[1].nodes.map((n) => n.p);
  const c = colonna(A, B, K);
  const s0 = spessore(A, B), s1 = spessore(c.A2, c.B2);
  const keep = Math.max(...s0.map((v, i) => Math.abs(v - s1[i])));
  const ys = [c.A2[0][1], c.B2[0][1], c.A2[20][1], c.B2[20][1]];
  check(keep < 0.01 && ys[0] === 0 && ys[1] === 0 && ys[2] === -10 && ys[3] === -10 && c.A2[20][0] > c.A2[0][0] + 2, `in.2 a stem 2 mm wide stays 2 mm wide (largest change ${keep.toFixed(3)} mm), its cuts at the same height, its top to the right`);
  const f: FontProject = { ...newFont(), info: { ...newFont().info, name: "NOVA Prova" }, glyphs: { H: { ...emptyGlyph(), status: "done", objects: [stem], reference: ["M 0 0 L 0 -10 H 2 Z"] } } };
  const before = JSON.stringify(f);
  const out = inclinaFont(f, 12, "Prova Inclinato");
  check(JSON.stringify(f) === before && out.font.info.name === "Prova Inclinato" && out.report.letters === 1, "in.2 the upright font is not changed; the new one has its name");

  // --- in.3
  check(inclinaName("NOVA Prova Larga", "Inclinato") === "Prova Larga Inclinato" && inclinaName("Corsivo", "Inclinato") === "Corsivo Inclinato", "in.3 the name proposed: without «NOVA» (rev 2929), with «Inclinato»");
  const d = inclinaPathD("M 0 0 L 0 -10 H 2 Z", K);
  check(d === `M 0 0 L ${Math.round(10 * K * 1e4) / 1e4} -10 L ${Math.round((2 + 10 * K) * 1e4) / 1e4} -10 Z`, `in.3 the outline loaded, slanted too: ${d}`);

  // --- in.4
  const shareD = await bareShare(inclinaObjects(P.letters[0].objects, K).objects, wasmEngine);
  const thin: DesignObject = { ...satin("t", 0, 0, 0, -10, 2), stitch: { ...satin("t", 0, 0, 0, -10, 2).stitch, spacing: 3 } as unknown as DesignObject["stitch"] };
  const shareThin = await bareShare([thin], wasmEngine);
  const rep = { look: [], letters: 2 } as InclinaReport;
  const broken: FontEngine = { ...wasmEngine, plan: async (doc) => (doc.objects.some((o) => o.id === "rotta") ? Promise.reject(new Error("no")) : wasmEngine.plan(doc)) };
  await sewnCheck({ ...newFont(), glyphs: { I: { ...emptyGlyph(), objects: inclinaObjects(P.letters[0].objects, K).objects }, J: { ...emptyGlyph(), objects: [{ ...satin("rotta", 0, 0, 0, -10, 2) }] } } }, broken, rep);
  check(rep.look.length === 1 && rep.look[0].ch === "J" && rep.look[0].what[0].kind === "unchecked", `in.4 a letter the engine cannot sew stays in the list, «not checked»: ${JSON.stringify(rep.look)}`);
  check(shareD !== null && shareD < 0.01 && shareThin !== null && shareThin > 0.01, `in.4 sewn by the engine: «I» slanted ${((shareD ?? 1) * 100).toFixed(1)} % without thread; a satin 3 mm apart ${((shareThin ?? 0) * 100).toFixed(0)} %`);

  // --- in.5
  await wireAppEngine();
  const store = memStore();
  setFontStore(() => store);
  const font: FontProject = {
    ...newFont(),
    info: { ...newFont().info, name: "NOVA Prova", font_license: "OFL-1.1" } as FontProject["info"],
    // an «H» too (the «I» again): without «H» or «n» «Avvicina» does not start, and the medallion would not be seen
    glyphs: Object.fromEntries([...P.letters, { ...P.letters[0], name: "H" }].map((l) => [l.name, { ...emptyGlyph(), status: "done", objects: l.objects }])),
  };
  startFont(font, null);
  await saveCurrent();
  const upright = session().dir!;
  const files = () => [...store.files.keys()].filter((k) => k.startsWith(upright + "/")).map((k) => k + ":" + store.files.get(k)!.length).sort().join();
  const was = files();
  changeFont((x) => ({ ...x, info: { ...x.info, leading: x.info.leading } }));
  await inclineFont("Prova Inclinato", 12);
  check(session().dir === upright && session().message?.kind === "error", `in.5 with unsaved changes it does not start: «${session().message?.text}»`);
  await saveCurrent();
  const own = new TextEncoder().encode("Licenza scritta a mano, per la prova.\n");
  await store.write(`${upright}/LICENSE`, own);
  const was2 = files();
  goTappa("spacing");
  await inclineFont("Prova Inclinato", 12);
  const s = session();
  check(s.dir !== upright && s.dir?.endsWith("Prova Inclinato") === true && String(s.font.info.name) === "Prova Inclinato" && !s.dirty && s.inclined?.refusal === null, `in.5 the new font saved in FONT and opened (${s.dir}), its distances made again (${s.inclined?.refusal})`);
  check(files() === was2 && was.length > 0, "in.5 the upright font's folder untouched");
  const html = renderToStaticMarkup(createElement(FontCreatorPanel));
  check(s.inclined?.report.look.map((r) => r.ch).join() === "S" && /Da guardare/.test(html) && /Se il font ha le grazie/.test(html), `in.5 the list (${s.inclined?.report.look.map((r) => r.ch).join(" ")}) and the red box of the serifs, in the panel`);
  const lic = store.files.get(`${s.dir}/LICENSE`);
  check(!!lic && new TextDecoder().decode(lic) === new TextDecoder().decode(own), `in.5 the upright font's own LICENSE goes with the slanted one: «${lic && new TextDecoder().decode(lic).trim()}»`);
  await inclineFont("Prova Inclinato", 12);
  check(session().message?.kind === "error" && /c'è già/.test(session().message?.text ?? ""), `in.5 a name already in FONT: «${session().message?.text}»`);
  // a medallion: its id in the upright font's work file
  const wf = `${upright}/${WORK_FILE}`;
  const work = JSON.parse(new TextDecoder().decode(store.files.get(wf)!));
  work.font.id = `${MEDALLION_ID}prova`;
  await store.write(wf, new TextEncoder().encode(JSON.stringify(work)));
  await openSaved(upright.slice("FONT/".length));
  goTappa("spacing");
  await inclineFont("Prova Medaglione Inclinato", 12);
  const m = session();
  check(m.inclined?.refusal === "medallion" && m.dir?.endsWith("Prova Medaglione Inclinato") === true, `in.5 a medallion slanted keeps its distances: ${m.inclined?.refusal} (${m.message?.text ?? m.dir})`);
  done("inclina");
})();
