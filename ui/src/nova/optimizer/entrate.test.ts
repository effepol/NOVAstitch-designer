// Module r, board B216 (rule of the human decision-maker, rev 2813: in a lettering no passage in sight is longer than
// 3 mm, fewer trims or not; in designs nothing changes).
// - en.1 the column after, 2.5 mm away, is begun high up, and the thread goes there slantwise, over 3 mm in sight; the
//   passage from its near side leaves less than 3, with no trim;
// - en.2 a column 4 mm away: no passage is short enough, one trim is put, and nothing else is;
// - en.3 the same objects without letters come out as they are.

import { check, done } from "../core/testkit";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { emptyDoc } from "../../store";
import { defaultStitch } from "../../lib/geometry";
import { planOf } from "../font-creator/fontkit";
import { enteredNear, type EntryTools } from "./entrate";
import { cutStretches, type Sewn } from "./tratti";
import { measurePlan } from "./planMeasure";

const K = { id: "k", name: "Nero", color: "#000000", brand: "", code: "" };
const column = (id: string, x: number, y0: number, y1: number, letter: number): DesignObject =>
  ({ id, name: id, thread: "k", visible: true, locked: false, trimAfter: false, stopAfter: false, link: "join", stitch: defaultStitch("satin"),
     text: { group: "g", glyph: id, letter, line: 0, word: 0 }, start: [x + 1.5, y0], end: [x + 3, y1],
     paths: [x, x + 3].map((v) => ({ closed: false, nodes: [{ p: [v, y0] as Vec2 }, { p: [v, y1] as Vec2 }] })) }) as unknown as DesignObject;
const doc = (gap: number, text = true): StitchDocument => ({ ...emptyDoc(), threads: [K],
  objects: [column("a", 0, 0, 6, 0), column("b", 3 + gap, 0, 12, 1)].map((o) => (text ? o : { ...o, text: undefined })) });
const sew = (d: StitchDocument): Sewn => { const plan = planOf(d); return { doc: d, plan, m: measurePlan(d.objects, plan, { overMax: 1, sewThrough: 3 }) }; };
const tools: EntryTools = { sew, limit: 3, fine: (a, b) => a.m.trims <= b.m.trims && a.m.jumps.length <= b.m.jumps.length };
const said = (s: Sewn) => `${s.m.trims} trims, ${s.m.longestSight.toFixed(2)} mm`;

const slant = sew(doc(2.5)), near = enteredNear(slant, tools);
check(slant.m.longestSight > 3 && near.m.longestSight <= 3 && near.m.trims === slant.m.trims && near.doc.objects.length === 3,
  `en.1 entered from its near side (${said(slant)} -> ${said(near)})`);
const far = sew(doc(4)), tried = enteredNear(far, tools), cut = cutStretches(tried, [], sew);
check(tried.m.longestSight > 3 && cut.m.longestSight <= 3 && cut.m.trims === far.m.trims + 1 && cut.doc.objects.filter((o) => o.trimAfter).length === 1 && cut.doc.objects.every((o) => o.ties === "both"),
  `en.2 too far: one trim, both pieces locked at both ends (${said(far)} -> ${said(cut)})`);
const plain = sew(doc(4, false));
check(enteredNear(plain, tools) === plain, "en.3 without letters nothing changes");
done("entrate");
