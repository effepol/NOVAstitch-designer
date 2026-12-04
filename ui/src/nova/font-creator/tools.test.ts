// Module k (Font Creator), part k-7: the tools.
// k.32 «Applica a tutte» the density → every glyph changes but the one retouched by hand
// k.36 «Componi accento» for à → the «a» copied, the sign added, the sign movable
// k.38 «Crea la versione destra→sinistra» → each glyph has its version, sewing order reversed,
//      start and end swapped; the saved font has rtl.svg too

import { check, done } from "../core/testkit";
import { setLanguage } from "../core/i18n";
import { useStore } from "../../store";
import type { DesignObject, SatinParams } from "../../types";
import { memStore, run, satin, wasmEngine } from "./fontkit";
import { emptyGlyph, newFont, type FontProject } from "./model";
import { inkBounds } from "./glyphs";
import { readFont, saveFont } from "./folder";
import { cellFrame } from "./cell";
import { accentOf, applyToAll, composeAccent, makeRtl, pieceEnds, reversedGlyph, trimPieces } from "./tools";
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
  const one = [{ ...satin("a", 0, 0, 0, -10, 2), start: [0, 0] as [number, number], end: [0, -10] as [number, number] }, run("b", [[2, 0], [2, -10]])];
  const rev = reversedGlyph(one);
  check(rev.map((o) => o.id).join() === "b,a" && JSON.stringify(rev[1].start) === "[0,-10]" && JSON.stringify(rev[1].end) === "[0,0]", "k.38 a glyph's right-to-left version: order reversed, start and end swapped");
  startFont(s);
  createRtl();
  s = session().font;
  check(s.rtl && Object.values(s.glyphs).every((x) => !x.objects.length || x.rtlObjects.length === x.objects.length), "k.38 every glyph has its right-to-left version");
  const st = memStore();
  const saved = await saveFont(s, st, wasmEngine);
  const rtl = st.files.get("FONT/Strumenti/rtl.svg");
  check(saved.ok && !!rtl && /GlyphLayer-H/.test(new TextDecoder().decode(rtl)), "k.38 the saved font has rtl.svg too, with the glyphs");
  const back = await readFont(st, "FONT/Strumenti", wasmEngine);
  check(back.rtl && back.glyphs.H.rtlObjects.length === 3, "the right-to-left version read back");
  // the right-to-left cell is retouched on its own
  startFont(back);
  openCell("I", "rtl");
  check(session().variant === "rtl" && useStore.getState().doc.objects.length === 1, "the right-to-left cell holds its own version");
  useStore.getState().commit((d) => ({ ...d, objects: [...d.objects, run("x", [[cellFrame(back).ox + 3, cellFrame(back).oy], [cellFrame(back).ox + 3, cellFrame(back).oy - 5]])] }));
  closeCell();
  check(session().font.glyphs.I.rtlObjects.length === 2 && session().font.glyphs.I.objects.length === 1, "…its retouch goes to it, not to the left-to-right glyph");
  check(makeRtl(newFont()).rtl, "a font with no glyph yet can be marked too");

  // trims between pieces
  const ii = s.glyphs.i.objects;
  check(pieceEnds(ii).join() === "0", "i: two pieces (the stem, the dot)");
  check(trimPieces(ii)[0].trimAfter && !trimPieces(ii)[1].trimAfter, "«Rasafilo tra i pezzi»: a trim after the stem");
  check(pieceEnds(s.glyphs.H.objects).length === 0, "H: one piece, no trim proposed");

  done("tools (k-7)");
})();
