// Module r: strada A in «Ottimizza disegno», stage 1 (the map, the postman's walk, the visits and passages). Small
// designs: two columns that touch are one walk with no trim; two apart are joined by a trim, made as the thread cut
// after the first visit (no passage stitched across), on the engine's real plan.

import { check, done } from "../core/testkit";
import type { StitchDocument } from "../../types";
import { emptyDoc } from "../../store";
import { planOf, satin } from "../font-creator/fontkit";
import { optimizeDesignA, stradaA } from "./stradaA";
import { optimizeDesign } from "./commands";

const RED = { id: "k1", name: "Rosso", color: "#cc0000", brand: "", code: "" };
const design = (objects: StitchDocument["objects"]): StitchDocument => ({ ...emptyDoc(), threads: [RED], objects: objects.map((o) => ({ ...o, thread: "k1" })) });
const trimsOf = (d: StitchDocument) => Array.from(planOf(d).flags).filter((f) => f & 2).length;

// an L: two columns meeting at a corner, one walk
{
  const doc = design([satin("A", 0, 0, 10, 0, 2), satin("B", 10, 0, 10, 10, 2)]);
  const r = stradaA(doc.objects, { rounds: 3, tries: 4 })!;
  check(r.tot.trims === 1 && r.route.route.every((it) => it.kind !== "trim"), `L: no trim inside the walk (model trims ${r.tot.trims})`);
  const out = optimizeDesignA(doc, { rounds: 3, tries: 4 });
  check(out.doc.objects.every((o) => !o.trimAfter), "L: no visit ends with a trim");
}

// two columns 20 mm apart: one trim between them, no stitched passage across
{
  const doc = design([satin("A", 0, 0, 10, 0, 2), satin("B", 0, 20, 10, 20, 2)]);
  const r = stradaA(doc.objects, { rounds: 3, tries: 4 })!;
  check(r.route.route.filter((it) => it.kind === "trim").length === 1, "apart: one trim in the route");
  const out = optimizeDesignA(doc, { rounds: 3, tries: 4 });
  const objs = out.doc.objects;
  const long = objs.filter((o) => o.stitch.type === "running" && (o.paths[0]?.nodes ?? []).some((n, i, a) => i > 0 && Math.hypot(n.p[0] - a[i - 1].p[0], n.p[1] - a[i - 1].p[1]) > 3));
  check(long.length === 0, `apart: no passage longer than 3 mm stitched (${long.map((o) => o.id).join(", ")})`);
  const k = objs.findIndex((o) => o.trimAfter);
  check(k >= 0 && objs[k].link === undefined && objs[k].ties !== "none" && objs[k].ties !== "start", `apart: the object before the trim ends the thread with a tie (${objs[k]?.id} ties ${objs[k]?.ties})`);
  check(k + 1 < objs.length && (objs[k + 1].ties === "start" || objs[k + 1].ties === "both"), "apart: the object after the trim starts with a tie");
  check(trimsOf(out.doc) >= 1 && trimsOf(out.doc) <= 2, `apart: the engine trims there (trims on the plan ${trimsOf(out.doc)})`);
}

// a corner contact (m's «corner» joint, 08/12): the move through it is listed, for the check on the real plan;
// the same contact as an ordinary joint is not
{
  const doc = design([satin("A", 0, 0, 10, 0, 2), satin("B", 14, 3, 14, 13, 2)]);
  const at: [number, number] = [11, 1];
  const c = stradaA(doc.objects, { rounds: 3, tries: 4, joints: [{ a: "A", b: "B", at, corner: true }] })!;
  check(c.tot.trims === 1 && c.corners.length === 1 && c.corners[0].id === `A|B|${at[0].toFixed(3)},${at[1].toFixed(3)}`, `corner: the move through the corner listed (${c.corners.map((x) => x.id).join(", ")}, model trims ${c.tot.trims})`);
  const o = stradaA(doc.objects, { rounds: 3, tries: 4, joints: [{ a: "A", b: "B", at }] })!;
  check(o.corners.length === 0, "corner: an ordinary joint is not listed");
  check(optimizeDesignA(doc, { rounds: 3, tries: 4 }).corners.used.length === 0, "corner: without the engine's plan no corner is used");
}

// «Ottimizza disegno» with strada A on request: the same visits as the port
{
  const doc = design([satin("A", 0, 0, 10, 0, 2), satin("B", 0, 20, 10, 20, 2)]);
  const out = optimizeDesign(doc, { strada: "A", rounds: 3, tries: 4 });
  const ids = out.doc.objects.map((o) => o.id).join(" ");
  check(out.changed && ids === optimizeDesignA(doc, { rounds: 3, tries: 4 }).doc.objects.map((o) => o.id).join(" "), `command: strada A on request (${ids})`);
  check(optimizeDesign(doc).doc.objects.every((o) => !(o as { visitOf?: string }).visitOf), "command: without the option, the optimizer of today");
}

done("stradaA");
