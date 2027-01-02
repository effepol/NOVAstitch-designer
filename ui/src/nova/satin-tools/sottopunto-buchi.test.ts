// The group's contour underlay round every counter and every part (contract rev 2187, the human decision-maker):
// 1. a counter's round hangs on the point of the outline's round nearest it that sees it straight
//    inside the shape, there and back on that point; where none sees it, the shortest way inside the
//    shape. A counter is never left out silently: where it cannot be reached the plan says so.
// 2. a part apart (the dot of the i and the like) gets its own contour underlay, sewn with its piece,
//    before it.
// Proof: the tribals 03/04/05 and the a with their counters covered (0 mm uncovered); the dot of the i
// covered; the b and the outer outlines as before; no jump, nothing outside the shape; the links changed
// only where a counter or a part is added. Before: sottopunto-prima.json (r-motore db3dc85; the tribals' links from d22f232, after #404).
// B167 (rev 2893–2896, beyond «Cucitura dritta fino a» the thread is cut): the tribals' runs that left the shape for more
// than that are cut there by split.ts's net, so those links start where they come back in: «sua» links 6, 9, 15, «sinistra»
// 6, 14, «destra» 2, 6, 12 from B167's making; the others as before.

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";
import { initSync } from "../../wasm/pkg/filum_wasm";
import { emptyDoc } from "../../store";
import type { DesignObject, Fabric, StitchDocument, Vec2 } from "../../types";
import { planSplit, regionsOf, contourWidth, splitWarnings, type Line } from "./split";
import { groupGraph } from "./group";
import { t } from "../core/i18n";
import tribal from "./tribal.json";
import lettere from "./lettere.json";
import prima from "./sottopunto-prima.json";

initSync({ module: readFileSync(path.join(process.cwd(), "src", "wasm", "pkg", "filum_wasm_bg.wasm")) });
type L = { fabric: Fabric; source: DesignObject; cuts: Line[]; rungs: Line[]; laps: Line[] | null; start: Vec2 | null; end: Vec2 | null; stitch: DesignObject["stitch"] };
type Before = { underlay: Vec2[] | string; order: string; links: string[] };
const T = tribal as unknown as { paths: DesignObject["paths"]; [k: string]: unknown };
const P = prima as unknown as Record<string, Before>;
const FILL = { type: "fill", method: "tatami", angle: 0, rowSpacing: 0.4, maxStitchLength: 3, underlay: true } as DesignObject["stitch"];
const docWith = (fabric: Fabric, o: DesignObject): StitchDocument => ({ ...emptyDoc(), fabric, threads: [{ id: o.thread, name: "Nero", color: "#060606", brand: "", code: "" }], objects: [o] });

const sub = (a: Vec2, b: Vec2): Vec2 => [a[0] - b[0], a[1] - b[1]];
const len = (a: Vec2) => Math.hypot(a[0], a[1]);
const segDist = (p: Vec2, a: Vec2, b: Vec2) => {
  const d = sub(b, a);
  const L2 = d[0] * d[0] + d[1] * d[1];
  const t = L2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]) / L2)) : 0;
  return len(sub(p, [a[0] + d[0] * t, a[1] + d[1] * t]));
};

interface Made {
  plan: NonNullable<ReturnType<typeof planSplit>>;
  source: DesignObject;
  W: number;
  objs: DesignObject[];
  underlays: DesignObject[];
}
const contourName = t("m.split.contour");
const made = (k: string): Made => {
  let source: DesignObject;
  let plan: ReturnType<typeof planSplit>;
  if (k in lettere) {
    const l = (lettere as unknown as Record<string, L>)[k];
    source = l.source;
    plan = planSplit(docWith(l.fabric, l.source), { id: l.source.id, cuts: l.cuts, directions: l.rungs, laps: l.laps ?? [], start: l.start, end: l.end, stitch: l.stitch as never });
  } else {
    const s = T[k] as { cuts: Line[]; directions: Line[] };
    source = { id: "s", name: "s", thread: "T1", visible: true, locked: false, paths: T.paths, stitch: FILL, trimAfter: false, stopAfter: false };
    plan = planSplit(docWith("cotton", source), { id: "s", cuts: s.cuts, directions: s.directions });
  }
  if (!plan || plan.blocked.length) throw new Error(`${k}: not made`);
  const g = plan.doc.nova!.splitGroups![0];
  const objs = plan.doc.objects.filter((o) => o.group === g.id);
  return { plan, source, W: contourWidth(g.stitch, undefined, plan.doc.fabric) ?? 0, objs, underlays: objs.filter((o) => o.stitch.type === "running" && o.name.endsWith(contourName)) };
};

// the shape's outlines in steps of 0.1 mm, each step: covered (an underlay within 0.6 mm), and the shape's width there
const rings = (o: DesignObject) => regionsOf(o).flatMap((r) => [{ kind: "outer", pts: r.outer.map((n) => n.p) }, ...r.holes.map((h) => ({ kind: "hole", pts: h.map((n) => n.p) }))]);
const uncovered = (m: Made, kind: "outer" | "hole") => {
  const all = rings(m.source);
  const segs = all.flatMap((r) => r.pts.map((p, i): [Vec2, Vec2] => [p, r.pts[(i + 1) % r.pts.length]]));
  const paths = m.underlays.map((u) => u.paths[0].nodes.map((n) => n.p));
  let mm = 0;
  for (const r of all.filter((x) => x.kind === kind))
    r.pts.forEach((a, i) => {
      const b = r.pts[(i + 1) % r.pts.length];
      const d = sub(b, a);
      const L = len(d);
      const n = Math.max(1, Math.ceil(L / 0.1));
      const nrm: Vec2 = [-d[1] / L, d[0] / L];
      for (let s = 0; s < n; s++) {
        const p: Vec2 = [a[0] + (d[0] * s) / n, a[1] + (d[1] * s) / n];
        if (paths.some((u) => u.some((q, j) => j > 0 && segDist(p, u[j - 1], q) <= 0.6))) continue;
        // narrower than the fabric's threshold: left out by the rule of 07/12
        let w = Infinity;
        for (const [s0, s1] of segs) {
          const e = sub(s1, s0);
          const den = nrm[0] * e[1] - nrm[1] * e[0];
          if (Math.abs(den) < 1e-12) continue;
          const ap = sub(s0, p);
          const tt = (ap[0] * e[1] - ap[1] * e[0]) / den;
          const u = (ap[0] * nrm[1] - ap[1] * nrm[0]) / den;
          if (tt > 0.02 && u >= 0 && u <= 1 && tt < w) w = tt;
        }
        if (w >= m.W) mm += L / n;
      }
    });
  return mm;
};
// every stretch of every underlay inside the shape (or on its outline, within 0.01 mm)
const outside = (m: Made) => {
  const all = rings(m.source);
  const inShape = (q: Vec2) => all.reduce((c, r) => {
    let x = false;
    r.pts.forEach((a, i) => {
      const b = r.pts[(i + 1) % r.pts.length];
      if (a[1] > q[1] !== b[1] > q[1] && q[0] < a[0] + ((q[1] - a[1]) * (b[0] - a[0])) / (b[1] - a[1])) x = !x;
    });
    return c !== x;
  }, false);
  const onLine = (q: Vec2) => all.some((r) => r.pts.some((a, i) => segDist(q, a, r.pts[(i + 1) % r.pts.length]) < 0.01));
  let bad = 0;
  for (const u of m.underlays) {
    const p = u.paths[0].nodes.map((n) => n.p);
    for (let j = 1; j < p.length; j++)
      for (const f of [0.1, 0.3, 0.5, 0.7, 0.9]) {
        const q: Vec2 = [p[j - 1][0] + (p[j][0] - p[j - 1][0]) * f, p[j - 1][1] + (p[j][1] - p[j - 1][1]) * f];
        if (!inShape(q) && !onLine(q)) bad++;
      }
  }
  return bad;
};
const r4 = (p: Vec2): Vec2 => [Math.round(p[0] * 1e4) / 1e4, Math.round(p[1] * 1e4) / 1e4];
// the same point as the file of before has it (3 decimals)
const same = (p: Vec2, q: Vec2) => Math.abs(p[0] - q[0]) < 0.0011 && Math.abs(p[1] - q[1]) < 0.0011;
// the path before, in order, inside the path now (only rounds added)
const keeps = (now: Vec2[], before: Vec2[]) => {
  let j = 0;
  for (const q of now) if (j < before.length && same(q, before[j])) j++;
  return j === before.length;
};
const order = (m: Made) => m.objs.map((o) => (m.underlays.includes(o) ? "u" : o.stitch.type === "satin" ? "s" : "l") + (o.link === "jump" ? "J" : "")).join("");
const linkPrints = (m: Made) => m.objs.filter((o) => o.stitch.type !== "satin" && !m.underlays.includes(o)).map((o) => createHash("sha256").update(JSON.stringify(o.paths[0].nodes.map((n) => r4(n.p)))).digest("hex").slice(0, 16));
const jumps = (s: string) => s.split("J").length - 1;

// --- the tribals and the a: the counters covered, the rest as before -------------------------------------------
for (const k of ["sua", "sinistra", "destra", "a"]) {
  const m = made(k);
  const before = P[k];
  const old = (typeof before.underlay === "string" ? P[before.underlay].underlay : before.underlay) as Vec2[];
  const now = m.underlays[0].paths[0].nodes.map((n) => n.p);
  check(uncovered(m, "hole") < 1e-9, `${k}: the counters covered (uncovered ${uncovered(m, "hole").toFixed(1)} mm)`);
  check(keeps(now, old), `${k}: the underlay of before is all there, in order (the outline's round as before; only the counters' rounds added)`);
  check(now.length > old.length, `${k}: the counters' rounds added (${old.length} → ${now.length} points)`);
  check(outside(m) === 0, `${k}: nothing of the underlay outside the shape (${outside(m)})`);
  check(order(m) === before.order && jumps(order(m)) === 0, `${k}: the same objects in the same order, no jump (${order(m)})`);
  check(JSON.stringify(linkPrints(m)) === JSON.stringify(before.links), `${k}: the links as before`);
  check(m.underlays.length === 1 && groupGraph(m.plan.doc, m.plan.doc.nova!.splitGroups![0].id)?.underlay?.id === m.underlays[0].id, `${k}: one contour underlay, the one the record names`);
  check(!splitWarnings(m.plan, "studio").includes("m.split.counterLeft"), `${k}: no counter left out`);
}

// --- the b: its counter was covered already; all as before --------------------------------------------------------
{
  const m = made("b");
  const now = m.underlays[0].paths[0].nodes.map((n) => n.p);
  const old = P.b.underlay as Vec2[];
  check(uncovered(m, "hole") < 1e-9 && uncovered(m, "outer") < 1e-9, "b: outline and counter covered");
  check(now.length === old.length && now.every((q, j) => same(q, old[j])), "b: the underlay exactly as before");
  check(order(m) === P.b.order && JSON.stringify(linkPrints(m)) === JSON.stringify(P.b.links), `b: objects and links as before (${order(m)})`);
}

// --- the i: the dot gets its own contour underlay, sewn with it, before it ------------------------------------------
{
  const m = made("i");
  check(uncovered(m, "outer") < 1e-9, `i: the stem and the dot covered (uncovered ${uncovered(m, "outer").toFixed(1)} mm)`);
  check(m.underlays.length === 2, `i: two contour underlays, the stem's and the dot's (${m.underlays.length})`);
  check(outside(m) === 0, `i: nothing of the underlays outside the shape (${outside(m)})`);
  // underlay, link, jump to the dot, link, the dot's satin, jump back, the stem's satin. 16/12: the dot is a column from
  // side to side (rails on two facing sides, no bare corner), so the jump back lands on the stem's satin start and the
  // link there is no more (before: ulJulsJls)
  check(order(m) === "ulJulsJs", `i: the dot's underlay right after the jump to the dot, before its satin (${order(m)}; before ${P.i.order})`);
  check(jumps(order(m)) === jumps(P.i.order), "i: no jump more than before");
  const dot = regionsOf(m.source).find((r) => r.outer.every((n) => n.p[1] > 9.9)) ?? regionsOf(m.source).reduce((p, r) => (r.outer.length < p.outer.length ? r : p));
  const inDot = (q: Vec2) => {
    const xs = dot.outer.map((n) => n.p[0]);
    const ys = dot.outer.map((n) => n.p[1]);
    return q[0] >= Math.min(...xs) - 1e-6 && q[0] <= Math.max(...xs) + 1e-6 && q[1] >= Math.min(...ys) - 1e-6 && q[1] <= Math.max(...ys) + 1e-6;
  };
  check(!!m.underlays[1] && m.underlays[1].paths[0].nodes.every((n) => inDot(n.p)), "i: the second underlay is the dot's, all in it");
  check(groupGraph(m.plan.doc, m.plan.doc.nova!.splitGroups![0].id)?.underlay?.id === m.underlays[0].id, "i: the record names the stem's (the first object)");
  // the links: the one before the jump to the dot as before; the one after the jump back is no more (16/12)
  const before = P.i.links;
  const now = linkPrints(m);
  check(now.length === before.length - 1 && now[0] === before[0], "i: the link before the dot as before, none after the jump back");
}

done("sottopunto-buchi");
