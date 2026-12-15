// PR 0 (contract rev 2164): after a fixed object the route starts where the engine's real plan ends it (its last stitch),
// not at its path's last node or E. A locked column (fixed) drawn from left to right, sewn by the engine from its
// right end (the stitch before is there): it really ends on the left. Y: a column 1 mm from the real end; Z: a column
// 1 mm from the path's last node. The route starts at the real end: Y first, no trim between X and Y.
import { check, done } from "../core/testkit";
import type { DesignObject, StitchDocument } from "../../types";
import { emptyDoc } from "../../store";
import { fillRect, planOf, satin } from "../font-creator/fontkit";
import { optimizeDesignA } from "./stradaA";
import { ends } from "./engineLoop";
import { type EngineCentre } from "./postman";
import { StitchEngine } from "../../wasm/pkg/filum_wasm";

const RED = { id: "k1", name: "Rosso", color: "#cc0000", brand: "", code: "" };
const design = (objects: StitchDocument["objects"]): StitchDocument => ({ ...emptyDoc(), threads: [RED], objects: objects.map((o) => ({ ...o, thread: "k1" })) });
const eng = new StitchEngine() as unknown as { satinCentre: (d: string, id: string) => unknown };
const centreOf = (dj: string, id: string) => { const c = eng.satinCentre(dj, id); return c == null ? null : ((typeof c === "string" ? JSON.parse(c) : c) as EngineCentre); };
const d2 = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0] - b[0], a[1] - b[1]);

{
  const X = { ...satin("X", 12, 5, 30, 5, 2), locked: true } as DesignObject;
  const doc = design([fillRect("F", 31, 6, 10, 10, 0), X, satin("Y", 11, 5, 1, 5, 3), satin("Z", 30, 3, 30, -7, 3)]);
  const pl = planOf(doc), xi = doc.objects.indexOf(doc.objects.find((o) => o.id === "X")!);
  const real = ends(pl).last.get(xi)!, believed = X.paths[0].nodes[X.paths[0].nodes.length - 1].p;
  check(d2(real, believed) > 3, `fine fissi: the case tells the two apart (real end (${real.map((v) => v.toFixed(2)).join(";")}), last node (${believed.join(";")}))`);
  const out = optimizeDesignA(doc, { rounds: 3, tries: 4, centreOf, planOf });
  const objs = out.doc.objects, base = (o: DesignObject) => (o as { visitOf?: string }).visitOf ?? o.id.replace(/-(v|rp)\d+$/, "");
  const k = objs.findIndex((o) => o.id === "X");
  const opl = planOf(out.doc), e = ends(opl);
  const xEnd = e.last.get(k)!, next = e.first.get(k + 1)!;
  check(base(objs[k + 1]) === "Y" && !objs[k].trimAfter, `fine fissi: after X the route goes to Y, no trim (${objs.map((o) => o.id + (o.trimAfter ? "✂" : "")).join(" ")})`);
  check(d2(xEnd, real) < 0.01 && d2(next, xEnd) <= 1.9, `fine fissi: the route starts at X's real end (end (${xEnd.map((v) => v.toFixed(2)).join(";")}), next stitch ${d2(next, xEnd).toFixed(2)} mm away)`);
}

done("fineFissi");
