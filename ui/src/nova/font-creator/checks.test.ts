// Module k (Font Creator), part k-5: the font's checks. Warnings only: the font
// is saved all the same. Outside the Font Creator nothing of this is said (k.20).
//
// k.9  a 4 mm font: «under 5 mm»
// k.10 a 0.8 mm satin stem (1 mm minimum in the guides): warning on the glyph
// k.11 A with a centre-walk underlay, B with zig-zag: «underlay unlike the other letters»
// k.12 a glyph with a foam object: the font is no longer usable in Ink/Stitch
// k.18 E with 1.0 mm satin bars: no warning
// k.19 Z with a 0.85 mm diagonal: «under 1 mm» on the glyph
// k.20 the same 0.85 mm diagonal in a normal design, outside the Font Creator: no Font Creator warning
// k.29 0.8 mm or 7.5 mm columns: a warning with a click to go there (one may go on); min_scale and max_scale from 1.0 and 7.0 mm
// k.37 a 7.0 mm satin column: no warning; 7.1 mm: a warning, one may go on

import { check, done } from "../core/testkit";
import { setLanguage } from "../core/i18n";
import { useStore } from "../../store";
import { defaultFoam } from "../3d/foam";
import { moduleIssues } from "../core/issueChecks";
import type { DesignObject, SatinParams } from "../../types";
import { install } from "./install";
import { memStore, run, satin, wasmEngine } from "./fontkit";
import { columnWidth, fontIssues, glyphIssues, scaleLimits } from "./checks";
import { emptyGlyph, newFont, type FontProject } from "./model";
import { setCapHeight } from "./guides";
import { saveFont } from "./folder";
import { closeCell, goToIssue, session, startFont } from "./session";

const glyph = (f: FontProject, ch: string, objects: DesignObject[]): FontProject => ({ ...f, glyphs: { ...f.glyphs, [ch]: { ...emptyGlyph(), status: "doing", objects } } });
const kinds = (f: FontProject, ch: string) => glyphIssues(f, ch).map((i) => i.kind);
const underlay = (o: DesignObject, u: Partial<SatinParams>): DesignObject => ({ ...o, stitch: { ...(o.stitch as SatinParams), underlayAuto: false, centerWalk: false, contourUnderlay: false, zigzagUnderlay: false, ...u } as DesignObject["stitch"] });

(async () => {
  setLanguage("it");
  const off = install();
  // a glyph ends where it is wide: no lock on a tip unless asked
  const H = (w: number) => [satin("l", 1, 0, 1, -15, 2.2), satin("bar", 1, -7.5, 9, -7.5, w), satin("r", 9, 0, 9, -15, 2.2)];

  // --- k.18 / k.10 / k.19
  let f = glyph(newFont(), "E", [satin("s", 1, 0, 1, -15, 2.2), satin("b1", 1, -15, 9, -15, 1.0), satin("b2", 1, -7.5, 8, -7.5, 1.0), satin("b3", 1, 0, 9, 0, 1.0), satin("end", 1, -3, 1, -12, 2.0)]);
  check(Math.abs(columnWidth(f.glyphs.E.objects[1])!.width - 1.0) < 0.01, "a column's width is measured (1.0 mm)");
  check(kinds(f, "E").length === 0, `k.18 E with 1.0 mm bars: no warning (${kinds(f, "E")})`);
  f = glyph(f, "H", H(0.8));
  check(glyphIssues(f, "H").some((i) => i.kind === "narrow" && i.objId === "bar" && /0,8 mm/.test(i.text)), "k.10 a 0.8 mm stem: the glyph is warned, the column named");
  f = glyph(f, "Z", [satin("top", 1, -15, 10, -15, 1.4), satin("diag", 10, -15, 1, 0, 0.85), satin("bottom", 1, 0, 10, 0, 1.4), satin("end", 10, -2, 10, -0.5, 2)]);
  const z = glyphIssues(f, "Z");
  check(z.length === 1 && z[0].kind === "narrow" && z[0].objId === "diag" && /0,85 mm/.test(z[0].text) && /1,0 mm/.test(z[0].text), `k.19 Z's 0.85 mm diagonal: «under 1 mm» (${z.map((i) => i.text)})`);
  // a tapered end is not a narrow column
  const taper = satin("t", 0, 0, 0, -15, 2);
  taper.paths = [
    { closed: false, nodes: [{ p: [-1, 0] }, { p: [-1, -12] }, { p: [0, -15] }] },
    { closed: false, nodes: [{ p: [1, 0] }, { p: [1, -12] }, { p: [0, -15] }] },
  ];
  check(!glyphIssues(glyph(newFont(), "I", [taper, satin("e", -1, -3, -1, -1, 2)]), "I").some((i) => i.kind === "narrow"), "a column ending in a point is not narrow");

  // --- k.37 / k.29
  const wide = (w: number) => glyph(newFont(), "O", [satin("w", 5, 0, 5, -15, w)]);
  check(kinds(wide(7.0), "O").every((k) => k !== "wide"), "k.37 a 7.0 mm column: no warning");
  const w71 = glyphIssues(wide(7.1), "O").find((i) => i.kind === "wide");
  check(!!w71 && /7,1 mm/.test(w71.text) && w71.objId === "w", "k.37 7.1 mm: a warning on the column");
  const st = memStore();
  const named = (x: FontProject) => ({ ...x, info: { ...x.info, name: "Prova", font_license: "OFL" } });
  const saved = await saveFont(named(wide(7.5)), st, wasmEngine);
  check(saved.ok, "k.37 k.29 …and one may go on: the font is saved");
  const lim = scaleLimits(glyph(glyph(newFont(), "I", [satin("i", 1, 0, 1, -15, 2)]), "l", [satin("l", 1, 0, 1, -16, 3.5)]));
  check(lim.min_scale === 0.5 && lim.max_scale === 2, `k.29 columns 2…3.5 mm: min_scale 0.5 (1.0 mm), max_scale 2 (7.0 mm) (${lim.min_scale}, ${lim.max_scale})`);
  const json = JSON.parse(new TextDecoder().decode(st.files.get("FONT/Prova/font.json")!));
  check(json.min_scale === 0.14 && json.max_scale === 1, `k.29 a 7.5 mm column: the font may shrink (to 1.0 mm) but not grow, 1 stays allowed (${json.min_scale}, ${json.max_scale})`);
  const st2 = memStore();
  await saveFont(named(glyph(newFont(), "I", [satin("i", 1, 0, 1, -15, 2)])), st2, wasmEngine);
  const j2 = JSON.parse(new TextDecoder().decode(st2.files.get("FONT/Prova/font.json")!));
  check(j2.min_scale === 0.5 && j2.max_scale === 3.5, `k.29 font.json carries the limits (${j2.min_scale}, ${j2.max_scale})`);

  // click to go there
  f = glyph(glyph(newFont(), "H", H(0.8)), "O", [satin("w", 5, 0, 5, -15, 7.5)]);
  startFont(f);
  const toGo = fontIssues(f).filter((i) => i.kind === "narrow" || i.kind === "wide");
  check(toGo.length === 2, "k.29 the font's check lists the 0.8 and the 7.5 mm columns");
  goToIssue(toGo[1]);
  check(session().editing === "O" && useStore.getState().selection.join() === "w", "k.29 a click opens the cell and selects the column");
  const inCell = moduleIssues(useStore.getState().doc, null).filter((i) => i.id.startsWith("k."));
  check(inCell.length === 1 && inCell[0].objId === "w" && /7,5/.test(inCell[0].detail), "in the open cell the program's Issues list has the glyph's warning");
  closeCell();

  // --- k.20: outside the Font Creator
  const userDoc = { ...useStore.getState().doc, objects: [satin("diag", 10, 10, 1, 25, 0.85)] };
  useStore.getState().setDoc(userDoc);
  check(moduleIssues(useStore.getState().doc, null).filter((i) => i.id.startsWith("k.")).length === 0, "k.20 a 0.85 mm diagonal in a normal design: no Font Creator warning");

  // --- k.9
  const small = { ...newFont(), guides: setCapHeight(newFont().guides, 4) };
  check(fontIssues(small).some((i) => i.kind === "small" && /5 mm/.test(i.text)), "k.9 a 4 mm font: «under 5 mm»");
  check(!fontIssues(newFont()).some((i) => i.kind === "small"), "a 15 mm font: no such warning");

  // --- k.11
  const centre = underlay(satin("a", 1, 0, 5, -15, 2), { centerWalk: true });
  const zig = underlay(satin("b", 1, 0, 1, -15, 2), { zigzagUnderlay: true });
  f = glyph(glyph(glyph(newFont(), "A", [centre, { ...centre, id: "a2" }]), "B", [zig]), "C", [{ ...centre, id: "c" }]);
  const u = fontIssues(f).filter((i) => i.kind === "underlay");
  check(u.length === 1 && u[0].ch === "B" && /zigzag/.test(u[0].text) && /centrale/.test(u[0].text), `k.11 A with centre walk, B with zig-zag: «underlay unlike the other letters» (${u.map((i) => i.text)})`);

  // --- k.12
  const foam = { ...satin("f", 1, 0, 1, -15, 3), stitch: { ...(satin("f", 1, 0, 1, -15, 3).stitch as SatinParams), foam: defaultFoam() } } as DesignObject;
  const fi = glyphIssues(glyph(newFont(), "F", [foam, satin("e", 4, -3, 4, -1, 2)]), "F").filter((i) => i.kind === "foam");
  check(fi.length === 1 && /Ink\/Stitch/.test(fi[0].text), "k.12 a foam object: the font is no longer usable in Ink/Stitch");

  // the closing lock on a satin's tip
  const tip = satin("t", 0, 0, 0, -15, 2);
  tip.paths = [
    { closed: false, nodes: [{ p: [-1, 0] }, { p: [-1, -12] }, { p: [0, -15] }] },
    { closed: false, nodes: [{ p: [1, 0] }, { p: [1, -12] }, { p: [0, -15] }] },
  ];
  check(glyphIssues(glyph(newFont(), "i", [tip]), "i").some((i) => i.kind === "lockTip" && i.objId === "t"), "the closing lock on a satin's tip: warned");
  check(!glyphIssues(glyph(newFont(), "i", [satin("s", 0, 0, 0, -10, 2), run("r", [[0, -12], [0, -13]])]), "i").some((i) => i.kind === "lockTip"), "…not when the glyph ends on a running line");

  // duplicates and empty cells
  f = glyph(glyph(newFont(), "O", [satin("o", 1, 0, 1, -15, 2)]), "0", [satin("o", 1, 0, 1, -15, 2)]);
  const all = fontIssues(f);
  check(all.some((i) => i.kind === "duplicate" && i.ch === "0" && /«O»/.test(i.text)), "a glyph equal to another: said");
  const empty = all.find((i) => i.kind === "empty");
  check(!!empty && !/«,»|,\s*\./.test(empty.text.split(":").slice(1).join(":")) && /\bA\b/.test(empty.text) && !/€/.test(empty.text), "empty cells are listed (the signs are optional)");

  off();
  done("font checks (k-5)");
})();
