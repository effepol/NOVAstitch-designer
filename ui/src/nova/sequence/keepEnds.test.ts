// Module b, part 3 — test b.26 (contract «b parte 3», 01/12): dividing, cloning, copying
// from the library keep the start (S) and end (E): transformed with the object, or on the
// piece that holds them (or the nearest within 2 mm); further than that they are lost.

import { check, done } from "../core/testkit";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { defaultStitch } from "../../lib/geometry";
import { cutFillObject, cutPathObject } from "../../lib/cut";
import { releaseCompound } from "../../lib/pathOps";
import { makeClone, syncClones } from "../../lib/clones";
import { splitSatin } from "../../lib/multicolorSatin";
import { insertItem, setLibrary } from "../edit/library";
import { keepEnds, distanceTo } from "./keepEnds";
import { design, fill, obj, poly, rails, satin, square } from "./corpus";

const same = (a: Vec2 | undefined, b: Vec2) => !!a && Math.abs(a[0] - b[0]) < 1e-6 && Math.abs(a[1] - b[1]) < 1e-6;
const owners = (pieces: DesignObject[]) => ({ s: pieces.findIndex((o) => o.start), e: pieces.findIndex((o) => o.end), ns: pieces.filter((o) => o.start).length, ne: pieces.filter((o) => o.end).length });

// the rule itself
{
  const a = obj("a", fill("tatami"), [square(0, 0, 10)]);
  const b = obj("b", fill("tatami"), [square(20, 0, 10)]);
  check(distanceTo(a, [5, 5]) === 0 && Math.abs(distanceTo(a, [11, 5]) - 1) < 1e-6, "inside a shape: 0 mm; beside it: how far");
  const r = owners(keepEnds({ start: [5, 5], end: [21.5, 5] }, [a, b]));
  check(r.s === 0 && r.e === 1 && r.ns === 1 && r.ne === 1, "S to the piece that holds it, E to the one it lies by");
  const far = owners(keepEnds({ start: [15, 5], end: [5, 15] }, [a, b]));
  check(far.ns === 0 && far.ne === 0, "more than 2 mm from every piece: lost");
  const near = owners(keepEnds({ start: [11.5, 5] }, [a, b]));
  check(near.s === 0, "within 2 mm: to the nearest piece");
}

// b.26 dividing: cutting a line, a fill, releasing a compound path, splitting a satin into stripes
{
  const line = obj("L", defaultStitch("running"), [poly([[0, 0], [40, 0]], false)], { start: [5, 0], end: [35, 0] });
  const cut = cutPathObject(line, [20, 0])!;
  const r = owners(cut);
  check(cut.length === 2 && r.s === 0 && r.e === 1 && same(cut[0].start, [5, 0]) && same(cut[1].end, [35, 0]), "b.26 cutting a line: S on the first piece, E on the second");

  const f = obj("F", fill("tatami"), [square(0, 0, 40)], { start: [5, 20], end: [35, 20] });
  const halves = cutFillObject(f, [20, -5], [20, 45])!;
  const h = owners(halves);
  check(halves.length === 2 && h.ns === 1 && h.ne === 1 && h.s !== h.e, "b.26 cutting a fill: S and E each on the half that holds it");

  const two = obj("C", defaultStitch("running"), [poly([[0, 0], [10, 0]], false), poly([[0, 20], [10, 20]], false)], { start: [9, 20], end: [1, 0] });
  const doc: StitchDocument = design([two]);
  const rel = releaseCompound(doc, ["C"]).doc.objects;
  const rr = owners(rel);
  check(rel.length === 2 && rr.s === 1 && rr.e === 0, "b.26 releasing a compound path: S and E go with their own path (not always the first)");

  const sat = obj("M", satin(), rails(10, 60, 40, 6), { start: [30, 41], end: [40, 45] });
  const stripes = splitSatin(sat, [{ thread: "t1", width: 1 } as never, { thread: "t1", width: 1 } as never])!;
  const st = owners(stripes);
  check(stripes.length === 2 && st.ns === 1 && st.ne === 1, "b.26 splitting a satin in stripes: S and E each on one stripe");
}

// b.26 cloning: the clone's start and end moved with it, and following the original's
{
  const o = obj("O", fill("tatami"), [square(0, 0, 20)], { start: [2, 3], end: [18, 17] });
  const c = makeClone(o, 5);
  check(same(c.start, [7, 8]) && same(c.end, [23, 22]), "b.26 a clone: S and E moved with it");
  const moved: DesignObject = { ...o, start: [4, 4] };
  const synced = syncClones({ ...design([o, c]), objects: [moved, c] }).objects[1];
  check(same(synced.start, [9, 9]), "b.26 the original's S changed: the clone's follows");
}

// b.26 copying from the library: the pieces' start and end placed with them
{
  const src: StitchDocument = design([obj("P", fill("tatami"), [square(0, 0, 10)], { start: [2, 5], end: [8, 5] })]);
  setLibrary({ schemaVersion: 1, items: [{ id: "p", kind: "nsd", file: "p.nsd", name: { it: "P", en: "P" }, license: "CC0-1.0", author: "t" } as never] }, { "p.nsd": JSON.stringify(src) });
  const out = insertItem(design([]), { itemId: "p", size: [20, 20] });
  const p = out.objects[0];
  // 10 mm become 20 mm, in the middle of the 200 mm hoop: (90, 90) to (110, 110)
  check(same(p.start, [94, 100]) && same(p.end, [106, 100]), `b.26 from the library: S and E placed with the piece (${p.start}, ${p.end})`);
}

done("start and end: remade objects (b.26)");
