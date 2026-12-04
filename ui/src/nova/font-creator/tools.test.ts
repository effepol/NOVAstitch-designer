// Module k (Font Creator), part k-7: the tools.
// k.32 «Applica a tutte» the density → every glyph changes but the one retouched by hand
// k.36 «Componi accento» for à → the «a» copied, the sign added, the sign movable
// k.38 «Crea la versione destra→sinistra» (k-13, 04/12) → start and end mirrored across the
//      middle of the cell, keeping their band (lowest quarter, highest, the rest); no letter
//      there: the letter at the same x in the other band; none: the nearest point in the band.
//      The first stitch is on the start, the last on the end (0.05 mm); no jump or trim inside
//      the letter; the object holding the start first, the one holding the end last; the
//      saved font has rtl.svg too, with the new points

import { check, done } from "../core/testkit";
import { setLanguage } from "../core/i18n";
import { useStore } from "../../store";
import type { DesignObject, SatinParams } from "../../types";
import { memStore, planOf, run, satin, wasmEngine } from "./fontkit";
import { emptyGlyph, newFont, type FontProject } from "./model";
import { inkBounds } from "./glyphs";
import { readFont, saveFont } from "./folder";
import { cellFrame } from "./cell";
import { accentOf, applyToAll, composeAccent, makeRtl, pieceEnds, trimPieces } from "./tools";
import { glyphEnds, rtlEnds, rtlGlyph } from "./rtl";
import { satinRails } from "../../lib/multicolorSatin";
import { emptyDoc } from "../../store";
import type { Vec2 } from "../../types";
import { applyAll, closeCell, composeAccentCell, createRtl, openCell, session, startFont } from "./session";

const glyph = (f: FontProject, ch: string, objects: DesignObject[]): FontProject => ({ ...f, glyphs: { ...f.glyphs, [ch]: { ...emptyGlyph(), status: "doing", objects } } });
const spacing = (o: DesignObject) => (o.stitch as SatinParams).spacing;
const withSpacing = (o: DesignObject, v: number): DesignObject => ({ ...o, stitch: { ...(o.stitch as SatinParams), spacing: v } as DesignObject["stitch"] });

(async () => {
  setLanguage("it");
  let f = newFont();
  f.info = { ...f.info, name: "Strumenti", font_license: "OFL" };
  f = glyph(f, "H", [satin("l", 1, 0, 1, -15, 2.2), satin("b", 1, -7.5, 9, -7.5, 1.2), satin("r", 9, 0, 9, -15, 2.2)]);
  f = glyph(f, "I", [satin("s", 1, 0, 1, -15, 2.2)]);
  f = glyph(f, "L", [satin("s", 1, 0, 1, -15, 2.2), satin("b", 1, 0, 8, 0, 1.4)]);
  f = glyph(f, "a", [satin("bowl", 1, 0, 1, -10.5, 1.9), satin("st", 7, 0, 7, -10.5, 1.9)]);
  f = glyph(f, "i", [satin("st", 1, 0, 1, -10.5, 1.9), satin("dot", 1, -12.5, 1, -13.8, 1.9)]);
  const base = spacing(f.glyphs.I.objects[0]);

  // --- k.32 through the cell: L retouched by hand, H is the model
  startFont(f);
  openCell("L");
  useStore.getState().commit((d) => ({ ...d, objects: d.objects.map((o) => withSpacing(o, 0.25)) }));
  openCell("H");
  check(session().font.glyphs.L.edited.includes("density"), "a density changed by hand on L: L says so");
  useStore.getState().commit((d) => ({ ...d, objects: d.objects.map((o) => withSpacing(o, 0.5)) }));
  applyAll(["density"]);
  let s = session().font;
  check(s.glyphs.I.objects.every((o) => spacing(o) === 0.5) && s.glyphs.a.objects.every((o) => spacing(o) === 0.5), `k.32 «Applica a tutte» the density: I and a take H's (${base} → 0.5)`);
  check(s.glyphs.L.objects.every((o) => spacing(o) === 0.25), "k.32 …not L, retouched by hand");
  check(/L/.test(session().message?.text ?? ""), "k.32 …and the user is told which was left");
  check(!s.glyphs.H.edited.length || s.glyphs.H.edited.includes("density"), "the model is the model");
  const r = applyToAll(s, "H", ["underlay"]);
  check(r.font.glyphs.L.objects.every((o) => spacing(o) === 0.25), "another group leaves the density alone");
  closeCell();

  // --- k.36
  check(accentOf("à")?.base === "a" && accentOf("é")?.sign === "acute" && accentOf("a") === null, "à is a with a grave accent, é an acute one");
  const fa = composeAccent(s, "à")!;
  const g = fa.glyphs["à"];
  check(g.objects.length === 3 && g.objects.slice(0, 2).every((o, i) => JSON.stringify(o.paths) === JSON.stringify(s.glyphs.a.objects[i].paths)), "k.36 «Componi accento» for à: the «a» copied");
  const sign = g.objects[2];
  const sb = inkBounds([sign])!;
  check(sign.stitch.type === "satin" && sb.y + sb.h < -10.5 && /accento/.test(sign.name), "k.36 …the sign added over the x-height, as an object of its own");
  check(new Set(g.objects.map((o) => o.id)).size === 3, "k.36 …with its own id: it can be selected and moved on its own");
  const fi = composeAccent(s, "ì")!;
  check(fi.glyphs["ì"].objects.length === 2 && !fi.glyphs["ì"].objects.some((o) => o.name === "dot"), "ì: the i without its dot, and the sign");
  check(composeAccent(newFont(), "à") === null, "no «a» yet: nothing composed");
  startFont(s);
  composeAccentCell("à");
  check(session().editing === "à" && useStore.getState().doc.objects.length === 3, "k.36 the cell of à opens with the letter and the sign");
  const id = useStore.getState().doc.objects[2].id;
  useStore.getState().commit((d) => ({ ...d, objects: d.objects.map((o) => (o.id === id ? { ...o, paths: o.paths.map((p) => ({ ...p, nodes: p.nodes.map((n) => ({ ...n, p: [n.p[0] + 1, n.p[1]] as [number, number] })) })) } : o)) }));
  closeCell();
  const moved = inkBounds([session().font.glyphs["à"].objects[2]])!;
  check(Math.abs(moved.x - (sb.x + 1)) < 1e-6, "k.36 the sign moved by hand stays where it was put");

  // --- k.38
  const M = { left: 1, right: 1 };
  const near = (p: Vec2 | undefined, q: Vec2, tol = 0.05) => !!p && Math.hypot(p[0] - q[0], p[1] - q[1]) <= tol;
  const pt = (p: Vec2) => `(${p[0].toFixed(2)}, ${p[1].toFixed(2)})`;
  /** The glyph sewn by the engine: its first and last stitch, the jumps and trims inside it. */
  const sewn = (objs: DesignObject[]) => {
    const p = planOf({ ...emptyDoc(), threads: [{ id: "k1", name: "Nero", color: "#000000", brand: "", code: "" }], objects: objs });
    const at = (i: number): Vec2 => [p.coords[2 * i], p.coords[2 * i + 1]];
    const real = [...p.flags.keys()].filter((i) => !(p.flags[i] & 16));
    const first = real.find((i) => !(p.flags[i] & 1))!;
    const last = real[real.length - 1];
    // (the last stitch carries the trim after the letter)
    const inside = real.filter((i) => i > first && i < last && p.flags[i] & 3).length;
    return { first: at(first), last: at(last), inside };
  };
  const outline = (o: DesignObject): Vec2[] => {
    const r = satinRails(o)!;
    return [...r[0], ...[...r[1]].reverse()];
  };
  const inPoly = (poly: Vec2[], q: Vec2) => {
    let c = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [a, b] = [poly[i], poly[j]];
      if (a[1] > q[1] !== b[1] > q[1] && q[0] < ((b[0] - a[0]) * (q[1] - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
    }
    return c;
  };
  const distTo = (poly: Vec2[], q: Vec2) => {
    let best = Infinity;
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i];
      const b = poly[(i + 1) % poly.length];
      const e: Vec2 = [b[0] - a[0], b[1] - a[1]];
      const k = Math.max(0, Math.min(1, ((q[0] - a[0]) * e[0] + (q[1] - a[1]) * e[1]) / (e[0] * e[0] + e[1] * e[1] || 1)));
      best = Math.min(best, Math.hypot(a[0] + e[0] * k - q[0], a[1] + e[1] * k - q[1]));
    }
    return best;
  };
  const holds = (o: DesignObject, q: Vec2) => inPoly(outline(o), q) || distTo(outline(o), q) <= 0.05;
  /** The common checks: first stitch on S, last on E, nothing cut inside the letter. */
  const sewsRight = (name: string, objs: DesignObject[], S: Vec2, E: Vec2) => {
    const x = sewn(objs);
    check(near(x.first, S), `k.38 ${name}: the first stitch is on the start ${pt(S)} (${pt(x.first)})`);
    check(near(x.last, E), `k.38 ${name}: the last stitch is on the end ${pt(E)} (${pt(x.last)})`);
    check(x.inside === 0, `k.38 ${name}: no jump or trim inside the letter (${x.inside})`);
  };

  // Z: left to right from the top left to the bottom right; right to left from the top right to the bottom left, same heights
  const Z = [satin("top", 0, -15, 8, -15, 1.5), satin("diag", 8, -15, 0, 0, 1.5), satin("bot", 0, 0, 8, 0, 1.5)];
  const zl = glyphEnds(Z)!;
  check(near(zl.start, [0, -15]) && near(zl.end, [8, 0]), `Z left to right: from the top left to the bottom right (${pt(zl.start)} → ${pt(zl.end)})`);
  const zr = rtlEnds(Z, M)!;
  check(zr.start[0] > 6 && Math.abs(zr.start[1] + 15) < 1e-6 && zr.end[0] < 2 && Math.abs(zr.end[1]) < 1e-6, `k.38 Z right to left: from the top right to the bottom left, at the same heights (${pt(zr.start)} → ${pt(zr.end)})`);
  sewsRight("Z", rtlGlyph(Z, M), zr.start, zr.end);

  // L: from the top of the stem to the end of the base; right to left from the bottom right to the bottom left,
  // the base sewn leftwards, a hidden run up the middle of the stem, the stem sewn down
  const Lg = [satin("stem", 1, -15, 1, 0, 2.2), satin("base", 1, 0, 8, 0, 1.4)];
  const lr = rtlEnds(Lg, M)!;
  check(lr.start[0] > 5 && Math.abs(lr.start[1]) <= 0.7 && lr.end[0] < 2.2 && Math.abs(lr.end[1]) <= 1.1, `k.38 L right to left: from the bottom right to the bottom left (${pt(lr.start)} → ${pt(lr.end)})`);
  const lo = rtlGlyph(Lg, M);
  sewsRight("L", lo, lr.start, lr.end);
  const satins = lo.filter((o) => o.stitch.type === "satin");
  check(satins.map((o) => o.id).join() === "base,stem", `k.38 L: the base first, the stem last (${lo.map((o) => o.id).join(" ")})`);
  // every running stitch inside the letter lies under a satin sewn after it (the last, onto E, along the stem's last stitch)
  const runs = lo.map((o, k) => [o, k] as const).filter(([o]) => o.stitch.type !== "satin");
  const hidden = runs.every(([o, k]) => {
    const pts = o.paths[0].nodes.map((n) => n.p);
    const after = lo.slice(k + 1).filter((x) => x.stitch.type === "satin");
    if (!after.length) return pts.every((q) => distTo(outline(satins[satins.length - 1]), q) <= 0.05 || holds(satins[satins.length - 1], q));
    return pts.every((q) => after.some((x) => holds(x, q)));
  });
  check(runs.length >= 1 && hidden, `k.38 L: the hidden runs pass only under satins sewn after them (${runs.length})`);

  // neither the mirror nor the other band finds the letter: the nearest point in its band
  const r1 = [satin("st", 1, 0, 1, -10, 2.2), satin("arm", 1, -5, 4, -5, 1.2)];
  const nr = rtlEnds(r1, M)!;
  check(near(nr.start, [2.1, 0]), `k.38 nothing mirrored nor at the same x up high: the nearest point of the letter down low (${pt(nr.start)})`);
  sewsRight("the stem with an arm", rtlGlyph(r1, M), nr.start, nr.end);

  // the object holding the start first, the one holding the end last (a glyph of running lines)
  const U = [run("a", [[0, -10], [0, 0]]), run("b", [[0, 0], [5, 0]]), run("c", [[5, 0], [5, -10]])];
  const ur = rtlEnds(U, M)!;
  const uo = rtlGlyph(U, M);
  check(uo.map((o) => o.id).join() === "c,b,a", `k.38 the object holding the start first, the one holding the end last (${uo.map((o) => o.id).join()})`);
  sewsRight("U", uo, ur.start, ur.end);

  startFont(s);
  createRtl();
  s = session().font;
  check(s.rtl && Object.values(s.glyphs).every((x) => !x.objects.length || x.objects.every((o) => x.rtlObjects.some((r) => r.id === o.id || r.id.startsWith(`${o.id}-`)))), "k.38 every glyph has its right-to-left version");
  const st = memStore();
  const saved = await saveFont(s, st, wasmEngine);
  const rtl = st.files.get("FONT/Strumenti/rtl.svg");
  check(saved.ok && !!rtl && /GlyphLayer-H/.test(new TextDecoder().decode(rtl)), "k.38 the saved font has rtl.svg too, with the glyphs");
  const points = (objs: DesignObject[]) => JSON.stringify(objs.map((o) => [o.start ?? null, o.end ?? null]));
  const back = await readFont(st, "FONT/Strumenti", wasmEngine);
  check(back.rtl && back.glyphs.H.rtlObjects.length === s.glyphs.H.rtlObjects.length, "the right-to-left version read back");
  // read back (placed in the cell by its margins): the same start and end, sewn the same way
  const bl = back.glyphs.L.rtlObjects;
  const sl = s.glyphs.L.rtlObjects;
  const shift = (o: DesignObject, k: number): Vec2 => [o.paths[0].nodes[0].p[0] - sl[k].paths[0].nodes[0].p[0], o.paths[0].nodes[0].p[1] - sl[k].paths[0].nodes[0].p[1]];
  const d = shift(bl[0], 0);
  const kept = (p: Vec2 | undefined, q: Vec2 | undefined) => !!p && !!q && near(p, [q[0] + d[0], q[1] + d[1]], 0.01);
  check(bl.length === sl.length && kept(bl[0].start, sl[0].start) && kept(bl[bl.length - 1].end, sl[sl.length - 1].end), `k.38 rtl.svg keeps the new start and end (${points([bl[0], bl[bl.length - 1]])})`);
  sewsRight("L read back from rtl.svg", bl, bl[0].start!, bl[bl.length - 1].end!);
  // the right-to-left cell is retouched on its own
  startFont(back);
  openCell("I", "rtl");
  const rtlI = back.glyphs.I.rtlObjects.length;
  check(session().variant === "rtl" && useStore.getState().doc.objects.length === rtlI && rtlI !== back.glyphs.I.objects.length, "the right-to-left cell holds its own version");
  useStore.getState().commit((d) => ({ ...d, objects: [...d.objects, run("x", [[cellFrame(back).ox + 3, cellFrame(back).oy], [cellFrame(back).ox + 3, cellFrame(back).oy - 5]])] }));
  closeCell();
  check(session().font.glyphs.I.rtlObjects.length === rtlI + 1 && session().font.glyphs.I.objects.length === 1, "…its retouch goes to it, not to the left-to-right glyph");
  check(makeRtl(newFont()).rtl, "a font with no glyph yet can be marked too");

  // trims between pieces
  const ii = s.glyphs.i.objects;
  check(pieceEnds(ii).join() === "0", "i: two pieces (the stem, the dot)");
  check(trimPieces(ii)[0].trimAfter && !trimPieces(ii)[1].trimAfter, "«Rasafilo tra i pezzi»: a trim after the stem");
  check(pieceEnds(s.glyphs.H.objects).length === 0, "H: one piece, no trim proposed");

  done("tools (k-7)");
})();
