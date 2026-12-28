// Module r, board B188 (decision-maker, rev 2765): a ring that sews over its own start, the bold «O» of a letter, is
// divided in two halves that sew it all. The start and the end lie on the same spot: the two halves both began there going
// the same way, one half was sewn twice and the other never; the check saw it and refused the whole route.
// - an.1 a bold ring with straight sides closed 0.7 mm over its start, between two legs: every stretch of it sewn, and
//   the route is kept, with fewer trims than letter by letter;
// - an.2 the same ring over its start by 0.4 mm, and one whose ends are 0.06 mm apart (a ring for the engine);
// - an.3 an open ring (its ends 3 mm apart): nothing written about the part.
import { check, done } from "../core/testkit";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { emptyDoc } from "../../store";
import { tidyStringify } from "../format/numbers";
import { satin } from "../font-creator/fontkit";
import { optimizerEngine } from "./optimizerEngine";
import { translate } from "./postman";
import { planWith, stradaAAnswer } from "./stradaAEngine";

const eng = optimizerEngine();
const R = 8, W = 6, SIDE = 5;
/** The «O» with straight sides (half circles of radius R above and below, sides 2 × SIDE): the point `s` mm along its middle
 *  line from the middle of its left side, going up, at `r` mm out from the line. */
const oval = (s: number, r: number): Vec2 => {
  const arc = Math.PI * R, total = 4 * SIDE + 2 * arc;
  s = ((s % total) + total) % total;
  const round = (y: number, a: number): Vec2 => [(R + r) * Math.cos(a), y + (R + r) * Math.sin(a)];
  if (s < SIDE) return [-R - r, -s];
  if (s < SIDE + arc) return round(-SIDE, Math.PI + (s - SIDE) / R);
  if (s < 3 * SIDE + arc) return [R + r, s - 2 * SIDE - arc];
  if (s < 3 * SIDE + 2 * arc) return round(SIDE, (s - 3 * SIDE - arc) / R);
  return [-R - r, total - s];
};
const LONG = 4 * SIDE + 2 * Math.PI * R;
/** The ring of that line, 6 mm wide, from the middle of its left side to `over` mm past it (negative: short of it). */
const ring = (over: number): DesignObject => {
  const n = 104;
  const path = (r: number) => ({ closed: false, nodes: Array.from({ length: n + 1 }, (_, i) => ({ p: oval(((LONG + over) * i) / n, r) })) });
  return { ...satin("O", 0, 0, 1, 0, W), paths: [path(-W / 2), path(W / 2)] } as DesignObject;
};
const leg = (id: string, x: number): DesignObject => satin(id, x, -15, x, 15, 3) as DesignObject;
const word = (over: number): StitchDocument =>
  ({ ...emptyDoc(), objects: [leg("L", -14), ring(over), leg("M", 14)].map((o, i) => ({ ...o, thread: "k", text: { group: "g", content: "IOI", letter: i + 1, glyph: "IOI"[i] } })), threads: [{ id: "k", name: "k", color: "#000000", brand: "", code: "" }] }) as unknown as StitchDocument;

/** The mm of the ring's middle line (one place each mm) with no row of stitches within 0.6 mm. */
const bare = (doc: StitchDocument): number[] => {
  const p = planWith(eng, doc), at = (i: number): Vec2 => [p.coords[2 * i], p.coords[2 * i + 1]];
  const rows: Vec2[] = [];
  for (let i = 1; i < p.flags.length; i++) {
    const o = doc.objects[p.objects[i]], a = at(i - 1), b = at(i);
    if (!o || (o.visitOf ?? o.id) !== "O" || o.stitch.type !== "satin" || p.flags[i] & 31) continue;
    if (Math.hypot(a[0] - b[0], a[1] - b[1]) > W * 0.8) rows.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]);
  }
  return Array.from({ length: Math.floor(LONG) }, (_, s) => s).filter((s) => { const q = oval(s, 0); return !rows.some((r) => Math.hypot(r[0] - q[0], r[1] - q[1]) < 0.6); });
};
const trims = (doc: StitchDocument) => Array.from(planWith(eng, doc).flags).filter((f) => f & 2).length;

const run = (over: number) => {
  const doc = word(over);
  const authors = new Map([["g", new Map(doc.objects.map((o) => [o.text!.letter as number, [o]]))]]);
  const r = stradaAAnswer(eng, { doc, authors, params: { rounds: 60, tries: 60 } });
  return { doc, r, halves: r.doc.objects.filter((o) => o.visitOf === "O" && o.span && !o.span.sparse) };
};

for (const [name, over] of [["an.1 over its start by 0.7 mm", 0.7], ["an.2 over its start by 0.4 mm", 0.4], ["an.2 its ends 0.06 mm apart", -0.06]] as const) {
  const { doc, r } = run(over);
  const v = r.report.verdict;
  check(v?.keep === "after" && !v.reds.length && trims(r.doc) < trims(doc) && !bare(r.doc).length,
    `${name}: ${JSON.stringify(v)}, trims ${trims(doc)} → ${trims(r.doc)}, mm not sewn ${bare(r.doc).join(" ") || "none"}`);
}
{
  const { doc, r, halves } = run(-3);
  check(r.report.verdict?.keep === "after" && bare(r.doc).join() === bare(doc).join() && halves.every((o) => o.span!.fromAt === undefined && o.span!.toAt === undefined),
    `an.3 an open ring: ${JSON.stringify(r.report.verdict)}, bare as drawn (${bare(doc).join(" ")}), ${halves.length} visits`);
}

// - an.4 a stem drawn in two columns, the end of one 0.4 mm over the other: a stretch sewn there belongs to the column the
//   route says. Taken for the other's, the end of its own was never sewn and the route was refused
{
  const doc = { ...word(-3), objects: [satin("O", 2.74, 0, 2.74, -8.13, 2), satin("U", 2.74, -15, 2.74, -7.73, 2)] } as unknown as StitchDocument;
  const line: Vec2[] = [[2.74, -8.13], [2.74, -7.73]];
  const of = (col: string) => translate(doc, { S: line[0], E: line[1], route: [{ kind: "satin", line, col }] }).steps.map((x) => (x.type === "visit" ? x.id : x.type)).join(" ");
  check(of("U") === "U" && of("O") === "O", `an.4 a stretch where two columns lie: ${of("U")}, ${of("O")}`);
}

// - an.5 (rev 2782) a closed ring, saved and opened again: sewn as it was judged. Its seam is both its start and its end: a
//   millionth of a mm off, and one half of the «O» was sewn twice and the other never
{
  // one rail a millionth off at the seam: the middle of the two, the seam, has one decimal more than the file keeps
  const seen = [1e-6, -1e-6, 3e-6, -3e-6].map((off) => {
    const doc = word(0), edge = (o: DesignObject) => ({ ...o, paths: o.paths.map((q, r) => (r ? q : { ...q, nodes: q.nodes.map((n, k) => (k % (q.nodes.length - 1) ? n : { ...n, p: [n.p[0], off] as Vec2 })) })) });
    const moved = JSON.parse(tidyStringify({ ...doc, objects: doc.objects.map((o) => (o.id === "O" ? edge(o) : o)) })) as StitchDocument;
    const authors = new Map([["g", new Map(moved.objects.map((o) => [o.text!.letter as number, [o]]))]]);
    const out = stradaAAnswer(eng, { doc: moved, authors, params: { rounds: 60, tries: 60 } }).doc;
    const again = JSON.parse(tidyStringify(out)) as StitchDocument;
    return { halves: out.objects.filter((o) => o.visitOf === "O" && !o.span?.sparse).length, a: planWith(eng, out).flags.length, b: planWith(eng, again).flags.length, bare: bare(again).length };
  });
  check(seen.every((x) => x.halves > 1 && x.a === x.b && !x.bare), `an.5 saved and opened again: ${JSON.stringify(seen)}`);
}

done("r anelli");
