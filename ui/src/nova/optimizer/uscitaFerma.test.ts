// Module r (rev 2515, human decision-maker; the bench designs f11, r15, r16, x14 and v1-10): a fill two millimetres
// from the next object of its thread, and yet a trim between them, because the route did not sew one of the two.
// - uf.1 a fill with an open outline (the engine closes it) enters the route: no trim before it;
// - uf.2 a fill followed by an object kept as drawn (a ripple) leaves on its side: no trim, the ripple as it was;
// - uf.3 the same with a line over the fill, sewn after it;
// - uf.4 far from the kept object the trim stays, and gets shorter;
// - uf.5 nothing to do, nothing done: the same list when no fill of the route comes before a kept object, or when the
//   fill has an E.

import { check, done } from "../core/testkit";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { emptyDoc } from "../../store";
import { defaultStitch } from "../../lib/geometry";
import "../font-creator/fontkit";
import { optimizerEngine } from "./optimizerEngine";
import { planWith, stradaAAnswer } from "./stradaAEngine";
import { towardKept } from "./uscitaFerma";

const eng = optimizerEngine();
const make = (id: string, type: "fill" | "running", l: Vec2[], closed: boolean, stitch: object = {}): DesignObject =>
  ({ id, name: id, thread: "k", visible: true, locked: false, trimAfter: false, stopAfter: false, stitch: { ...defaultStitch(type), ...stitch }, paths: [{ closed, nodes: l.map((p) => ({ p })) }] }) as unknown as DesignObject;
const box = (x: number, y: number, w: number, h: number): Vec2[] => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
const doc = (objects: DesignObject[]): StitchDocument => {
  const e = emptyDoc();
  return { ...e, threads: [{ id: "k", name: "Nero", color: "#000000", brand: "", code: "" }], objects, machine: { ...e.machine, sewThrough: 3, trimDistance: 10 } } as StitchDocument;
};
type Side = { trims: number; pieces: number; cutTravel: number; sight: number };
const run = (objects: DesignObject[]) => {
  const a = stradaAAnswer(eng, { doc: doc(objects), params: { rounds: 60, tries: 100 } }) as unknown as { doc: StitchDocument; report: { before: Side; after: Side; verdict: { keep: string } } };
  return { ...a.report, kept: a.report.verdict.keep, out: a.doc.objects };
};
const f1 = (v: number) => v.toFixed(2);
const F = make("F", "fill", box(16, 21, 14, 16), true);
const say = (r: ReturnType<typeof run>) => `trims ${r.before.trims} → ${r.after.trims}, in sight ${f1(r.after.sight)} mm, cut travel ${f1(r.before.cutTravel)} → ${f1(r.after.cutTravel)}, ${r.kept}`;

const open = run([F, make("X", "fill", box(32.3, 24, 7, 7), false)]);
check(open.kept === "after" && open.before.trims === 2 && open.after.trims === 1 && open.after.sight <= 3 && !open.after.pieces, `uf.1 a fill with an open outline: ${say(open)}`);

const ripple = make("X", "running", box(32.3, 24, 7, 7), true, { ripple: { lines: 6 } });
const rip = run([F, ripple]), kept = rip.out.find((o) => o.id === "X");
check(rip.kept === "after" && rip.before.trims === 2 && rip.after.trims === 1 && rip.after.sight <= 3 && !rip.after.pieces, `uf.2 before a ripple: ${say(rip)}`);
check(JSON.stringify(kept?.paths) === JSON.stringify(ripple.paths) && JSON.stringify(kept?.stitch) === JSON.stringify(ripple.stitch), "uf.2 the ripple stays as drawn");

const over = run([F, make("X", "running", [[14.5, 26], [32, 31]], false)]);
check(over.kept === "after" && over.after.trims < over.before.trims && over.after.sight <= 3 && !over.after.pieces, `uf.3 before a line over the fill: ${say(over)}`);

const far = run([F, make("X", "running", box(42, 24, 7, 7), true, { ripple: { lines: 6 } })]);
check(far.kept === "after" && far.after.trims === far.before.trims && far.after.cutTravel < far.before.cutTravel - 1, `uf.4 12 mm away: ${say(far)}`);

const steer = towardKept(doc([]), (d) => planWith(eng, d)), G = make("G", "fill", box(33, 21, 8, 16), true), l1 = [F, G], l2 = [{ ...F, end: [16, 37] as Vec2 }, ripple];
check(steer(l1, new Set(["F", "G"])) === l1 && steer(l2, new Set(["F"])) === l2 && steer([F, ripple], new Set(["F"]))[0].end?.[0] === 30, "uf.5 only a fill of the route, without an E, before a kept object");

done("uscitaFerma");
