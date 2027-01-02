// Module r: the optimizer's passages are plain straight stitch (rev 2078, the human decision-maker).
// r.2078.1 the design's first running is a triple: the passage -rp is plain straight stitch, one pass, the base length
// r.2078.2 the design's first running has a ripple, a motif and its own length: the passage is the same plain stitch
// r.2078.3 no running in the design: the same plain stitch, as before
// r.2081.1 a triple first, then a plain running of 2.0 mm: the passage is plain, one pass, 2.0 mm (its length)
// r.2081.2 only runnings that are not plain (random length, cutwork, a length pattern): the base length

import { check, done } from "../core/testkit";
import type { DesignObject, StitchDocument } from "../../types";
import { defaultStitch } from "../../lib/geometry";
import { satin } from "../font-creator/fontkit";
import { asStretches, type Translation } from "./postman";

const col = { ...satin("A", 0, 0, 10, 0, 2), thread: "k1" } as DesignObject;
const line = (stitch: DesignObject["stitch"]): DesignObject =>
  ({ ...col, id: "L", name: "linea", stitch, paths: [{ closed: false, nodes: [{ p: [0, 5] }, { p: [10, 5] }] }] }) as DesignObject;
const t: Translation = { steps: [{ type: "passage", line: [[0, 0], [0, 4]], why: "sight", items: [] }], unplaced: [], cover: new Map() };
const base = defaultStitch("running") as DesignObject["stitch"] & { length: number };
const passageOf = (objects: DesignObject[]) => {
  const out = asStretches({ objects } as unknown as StitchDocument, t) as DesignObject[];
  return out.find((o) => /-rp\d+$/.test(o.id))!;
};
const plain = (o: DesignObject, length = base.length) => {
  const s = o.stitch as DesignObject["stitch"] & { repeats?: number; beanRepeats?: number; length?: number; ripple?: unknown; motif?: unknown };
  return s.type === "running" && (s.repeats ?? 1) === 1 && (s.beanRepeats ?? 0) === 0 && !s.ripple && !s.motif && s.length === length;
};

const triple = { ...defaultStitch("running"), beanRepeats: 2 } as DesignObject["stitch"];
check(plain(passageOf([line(triple), col])), "r.2078.1 first running a triple: the passage is plain straight stitch, one pass, the base length");
const fancy = { ...defaultStitch("running"), length: 4, ripple: { lines: 3 }, motif: { kind: "dot", size: 1 } } as unknown as DesignObject["stitch"];
check(plain(passageOf([line(fancy), col])), "r.2078.2 first running with ripple, motif and its own length: the same plain stitch");
check(plain(passageOf([col])), "r.2078.3 no running in the design: the same plain stitch");

const two = { ...defaultStitch("running"), length: 2 } as DesignObject["stitch"];
check(plain(passageOf([line(triple), { ...line(two), id: "L2" }, col]), 2), "r.2081.1 a triple first, then a plain running of 2.0 mm: the passage is plain, one pass, 2.0 mm");
const notPlain = [{ ...two, randomLength: 10 }, { ...two, cutworkNeedle: 1 }, { ...two, lengthPattern: [2, 1] }] as DesignObject["stitch"][];
check(plain(passageOf([...notPlain.map((st, i) => ({ ...line(st), id: `N${i}` })), col])), "r.2081.2 only runnings that are not plain (random length, cutwork, a length pattern): the base length");

done("passaggiDritti");
