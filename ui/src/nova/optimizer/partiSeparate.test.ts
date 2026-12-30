// Module r, rev 3094 (the human decision-maker): the parts of a thread are searched each by itself only where no way joins
// them but a trim.
// - pa.1 two columns 32 mm apart with another colour's fill sewn later between them: a way under the fill joins them, so
//   they are one part, sewn with no trim between;
// - pa.2 without that fill: two parts, a trim between them, the first drawn first when both ways are as long;
// - pa.3 a search remembered (StradaAParams.made) gives the same design as one made again, and is found again for the
//   same objects with their fields written in another order;
// - pa.4 two lines apart, sewn after another colour: both are sewn, none lost.

import { check, done } from "../core/testkit";
import type { DesignObject, StitchDocument } from "../../types";
import { emptyDoc } from "../../store";
import "../font-creator/fontkit";
import { optimizerEngine } from "./optimizerEngine";
import { optimizeDesignAWith } from "./stradaAEngine";
import { PROGRAM_SEARCH } from "./params";

const eng = optimizerEngine();
const line = (closed: boolean, pts: number[][]) => ({ closed, nodes: pts.map((p) => ({ p })) });
const object = (id: string, thread: string, stitch: object, paths: object[]) =>
  ({ id, name: id, thread, visible: true, locked: false, trimAfter: false, stopAfter: false, stitch, paths }) as unknown as DesignObject;
const column = (id: string, x: number) => object(id, "b", { type: "satin", spacing: 0.4, centerWalk: true, pullComp: 0.2 }, [line(false, [[x, 5], [x, 30]]), line(false, [[x + 4, 5], [x + 4, 30]])]);
const A = column("a", 6), B = column("b", 42);
const RED = object("r", "r", { type: "fill", method: "tatami", angle: 0, rowSpacing: 0.4, maxStitchLength: 3.5, underlay: false }, [line(true, [[11, 8], [41, 8], [41, 27], [11, 27]])]);
const doc = (objects: DesignObject[]): StitchDocument => ({ ...emptyDoc(), threads: [{ id: "b", name: "Blu", color: "#1f4e9e", brand: "", code: "" }, { id: "r", name: "Rosso", color: "#c62828", brand: "", code: "" }], objects });
const run = (objects: DesignObject[], more: object = {}) => optimizeDesignAWith(eng, doc(objects), { ...PROGRAM_SEARCH, ...more });
const blue = (r: ReturnType<typeof run>) => r.doc.objects.filter((o) => o.thread === "b");
const parts = (r: ReturnType<typeof run>) => r.threads.filter((t) => t.thread === "b").length;
const first = (r: ReturnType<typeof run>) => blue(r).map((o) => o.visitOf ?? o.id).find((id) => id === "a" || id === "b");

{
  const r = run([A, B, RED]);
  check(parts(r) === 1 && blue(r).slice(0, -1).every((o) => !o.trimAfter), `pa.1 joined under the later fill: one part, no trim between (${parts(r)} parts)`);
}
{
  const r = run([A, B]), back = run([B, A]), cuts = blue(r).slice(0, -1).filter((o) => o.trimAfter).length;
  check(parts(r) === 2 && cuts === 1, `pa.2 no way between them: two parts, one trim between (${parts(r)} parts, ${cuts} trims)`);
  check(first(r) === "a" && first(back) === "b", `pa.2 as long either way: the first drawn first (${first(r)}, ${first(back)})`);
}
{
  const made = new Map(), once = run([A, B], { made }), n = made.size, twice = run([A, B], { made }), fresh = run([A, B]);
  const text = (r: ReturnType<typeof run>) => JSON.stringify(r.doc.objects);
  const turned = [A, B].map((o) => Object.fromEntries(Object.entries(o).reverse()) as unknown as DesignObject);
  run(turned, { made });
  check(n > 0 && made.size === n && text(once) === text(twice) && text(once) === text(fresh), `pa.3 the search remembered gives the same design (${n} searches)`);
}
{
  const l = (id: string, x: number) => object(id, "b", { type: "running", stitchLength: 2.5 }, [line(false, [[x, 5], [x, 25]])]);
  const r = run([{ ...column("c", 60), thread: "r" }, l("l1", 6), l("l2", 30)]), sewn = new Set(blue(r).map((o) => o.visitOf ?? o.id));
  check(parts(r) === 2 && sewn.has("l1") && sewn.has("l2"), `pa.4 two lines apart after another colour: both sewn (${[...sewn]})`);
}
done("partiSeparate");
