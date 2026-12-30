// The links of a group go as before 08/12 (contract rev 2156): the «corner» rule of 08/12 (a contact
// no longer than 0.3 mm, found both ways) stays for module r's graph and for the order of the pieces;
// the way of the links between two pieces goes through the contact as the rule before 08/12 put it.
// On the tribal shape, every link of the three groups has the length main gave before (b52d176):
// with the way through the new contact point, two links a group went round a corner, 1.5 to 3.4 mm longer.
// The contour underlay (#0) is the one exception: since rev 2187 (#409) it also goes round the
// shape's holes, so it is longer; its length is checked on its own (UNDERLAY), the links one by one.

import { check, done } from "../core/testkit";
import { emptyDoc } from "../../store";
import type { DesignObject, StitchDocument } from "../../types";
import { planSplit, type Line } from "./split";
import { pieceGraph } from "./sequence";
import tribal from "./tribal.json";

type Set = { cuts: Line[]; directions: Line[] };
const T = tribal as unknown as { paths: DesignObject["paths"]; sua: Set; sinistra: Set; destra: Set };
const FILL = { type: "fill", method: "tatami", angle: 0, rowSpacing: 0.4, maxStitchLength: 3, underlay: true } as DesignObject["stitch"];
const len = (o: DesignObject) => {
  const n = o.paths[0].nodes.map((x) => x.p);
  let l = 0;
  for (let i = 1; i < n.length; i++) l += Math.hypot(n[i][0] - n[i - 1][0], n[i][1] - n[i - 1][1]);
  return l;
};

// the contour underlay first, then the links in the order they are sewn (mm, as main gave them). B167 (rev 2893–2896): the
// runs that left the shape for more than «Cucitura dritta fino a» are cut by split.ts's net and start where they come back
// in: «sua» #7 52.78 → 45.9, #10 53.83 → 47.37, #16 21.96 → 17.769; «sinistra» #7 52.78 → 45.9, #15 34.22 → 27.546;
// «destra» #3 52.81 → 46.251, #7 53.83 → 47.37, #13 21.96 → 17.769
/** The contour underlay with the holes (rev 2187, #409): the same on the three groups (same shape). */
const UNDERLAY = 678.933;
const BEFORE: Record<keyof Omit<typeof T, "paths">, number[]> = {
  sua: [601.44, 4.49, 31.3, 6.42, 3.83, 31.43, 49.08, 45.9, 2.33, 70.42, 47.37, 9.12, 24.58, 22.63, 15.87, 5.57, 17.769],
  sinistra: [601.44, 4.49, 31.3, 6.42, 3.83, 31.43, 49.08, 45.9, 2.33, 39.79, 30.21, 21.65, 16.25, 4.89, 49.34, 27.546, 6.65, 20.83, 3.92],
  destra: [601.44, 4.49, 62.53, 46.251, 2.34, 54.82, 77.14, 47.37, 9.55, 24.8, 22.4, 16.03, 5.56, 17.769],
};

for (const name of ["sua", "sinistra", "destra"] as const) {
  const doc: StitchDocument = {
    ...emptyDoc(),
    fabric: "cotton",
    threads: [{ id: "T1", name: "Nero", color: "#060606", brand: "", code: "" }],
    objects: [{ id: "s", name: "s", thread: "T1", visible: true, locked: false, paths: T.paths, stitch: FILL, trimAfter: false, stopAfter: false }],
  };
  const p = planSplit(doc, { id: "s", cuts: T[name].cuts, directions: T[name].directions });
  check(!!p && !p.blocked.length, `tribal «${name}»: the group is made`);
  if (!p) continue;
  const links = p.doc.objects.filter((o) => o.stitch.type !== "satin").map(len);
  // the underlay: before 08/12 601.44 mm round the outside; now also round the holes
  check(Math.abs(links[0] - UNDERLAY) <= 0.006 && links[0] > BEFORE[name][0], `tribal «${name}»: the contour underlay also goes round the holes (${links[0].toFixed(2)} mm, ${BEFORE[name][0]} round the outside only)`);
  const want = BEFORE[name].map((l, k) => (k === 0 ? UNDERLAY : l));
  const off = links.map((l, k) => (Math.abs(l - (want[k] ?? -1)) > 0.006 ? `#${k} ${l.toFixed(2)} (before ${want[k]})` : null)).filter(Boolean);
  check(links.length === want.length && !off.length, `tribal «${name}»: ${links.length} links, each as long as before 08/12 ${off.length ? JSON.stringify(off) : ""}`);

  // the graph for r keeps the corners of 08/12
  const satins = p.doc.objects.filter((o) => o.stitch.type === "satin");
  const g = pieceGraph(satins.map((o) => ({ id: o.id, rails: [o.paths[0].nodes.map((n) => n.p), o.paths[1].nodes.map((n) => n.p)] })));
  check(g.joints.some((j) => j.kind === "corner"), `tribal «${name}»: r's graph still shows the corners (${g.joints.filter((j) => j.kind === "corner").length})`);
}

done("collegamenti");
