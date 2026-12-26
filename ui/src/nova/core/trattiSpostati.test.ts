// NOVAstitch (module q, data, Architect, B112): a column sewn in several visits (after «Ottimizza»), moved, turned, scaled,
// copied, imported: the same stitches as where it was. Before, the visits kept looking for their stretch in the old place.
//   q.188 transformObject, mapGeometry and a letter moved: the stitches of the design, moved
//   q.189 copied: the visits are of the copy's column, all of the same one; a passage runs under the line's copy

import { check, done } from "./testkit";
import { freshCopies } from "../../lib/copies";
import { rotateAbout, transformObject, translateMat, type Mat } from "../../lib/geometry";
import { mapGeometry } from "../../lib/textLayout";
import { emptyDoc } from "../../store";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { planOf, run, satin, wireAppEngine } from "../font-creator/fontkit";
import { moved } from "../font-creator/lettering";

const column = satin("a", 0, 0, 0, 30, 4);
const visit = (id: string, from: number, to: number, underlay: "column" | "none"): DesignObject => ({ ...column, id, visitOf: "a", span: { from: [0, from], to: [0, to], underlay }, link: "join", trimAfter: false });
const objects = [visit("a-v1", 15, 30, "column"), visit("a-v2", 0, 15, "none")];
const docOf = (objs: DesignObject[]) => ({ ...emptyDoc(), threads: [{ id: column.thread, name: "", color: "#000000" }], objects: objs }) as unknown as StitchDocument;
const at = (m: Mat) => ([x, y]: Vec2): Vec2 => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];

void (async () => {
  await wireAppEngine();
  const was = planOf(docOf(objects));
  const count = was.flags.reduce((n, f) => n + (f & 3 ? 0 : 1), 0);
  check(count > 100, `the column in two visits (${count} stitches)`);
  /** The farthest a stitch is from where `f` takes it, mm; Infinity: not the same stitches. */
  const off = (objs: DesignObject[], f: (p: Vec2) => Vec2) => {
    const now = planOf(docOf(objs));
    if (now.flags.length !== was.flags.length) return Infinity;
    return Math.max(...[...now.flags].map((_, i) => { const [x, y] = f([was.coords[2 * i], was.coords[2 * i + 1]]); return Math.hypot(x - now.coords[2 * i], y - now.coords[2 * i + 1]); }));
  };
  for (const [what, m, deg] of [["50 mm down", translateMat(0, 50), 0], ["10 mm up", translateMat(0, -10), 0], ["turned by 90°", rotateAbout(90, 20, 20), 90]] as [string, Mat, number][]) {
    check(off(objects.map((o) => transformObject(o, m, deg)), at(m)) < 0.02, `q.188 ${what}: every stitch where it goes`);
    check(off(objects.map((o) => mapGeometry(o, at(m))), at(m)) < 0.02, `q.188 ${what}, as a lettering is placed`);
  }
  check(off(objects.map((o) => moved(o, [7, 31])), ([x, y]) => [x + 7, y + 31]) < 0.02, "q.188 a letter moved");

  const line = run("l", [[0, 0], [20, 0]]);
  const under = { ...run("p", [[2, 0], [9, 0]]), along: { line: "l", from: [2, 0], to: [9, 0] } } as DesignObject;
  const all = docOf([...objects, line, under]);
  const [v1, v2, l, p] = freshCopies(all, all.objects).objects;
  check(v1.visitOf === v2.visitOf && v1.visitOf !== "a" && !!v1.visitOf, "q.189 the copy's visits: of one column, not of the original's");
  check(p.along?.line === l.id && l.id !== "l", "q.189 the passage under the copy of the line");
  check(!("along" in freshCopies(all, [under]).objects[0]), "q.189 the passage copied without its line: on its own path");
  check(off([v1, v2], (q) => q) < 0.001, "q.189 the copy: the same stitches");
  const m = transformObject(under, translateMat(3, 4)).along!;
  check(m.from.join() === "5,4" && m.to.join() === "12,4", "q.188 a passage under a line: its places move with it");
  done("the visits of a column, moved and copied");
})();
