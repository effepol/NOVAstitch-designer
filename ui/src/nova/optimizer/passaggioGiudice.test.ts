// Module r, contract rev 2191 (rev 2081 holds, rev 1900 superseded): the judge of strada A cuts every passage with the
// length the passage is written with (postman's passageLength: the design's first plain straight stitch, else the base),
// not with a fixed 2 mm.
// - pg.1 passageLength / passageStitch: the base without a plain straight stitch; a triple or a bean is not plain; the
//   first plain one's length;
// - pg.2 case x12 with a plain straight line of 1.8 mm: every passage written by the route has the stitch of
//   passageStitch, and its length is the one the judge used (passageLength of the design).

import { check, done } from "../core/testkit";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { emptyDoc } from "../../store";
import { defaultStitch } from "../../lib/geometry";
import "../font-creator/fontkit";
import { optimizerEngine } from "./optimizerEngine";
import { stradaAAnswer } from "./stradaAEngine";
import { passageLength, passageStitch } from "./postman";
import { PROGRAM_SEARCH } from "./params";

const eng = optimizerEngine();
const K = { id: "k", name: "Nero", color: "#000000", brand: "", code: "" };
const obj = (id: string, stitch: DesignObject["stitch"], pts: number[][], closed: boolean): DesignObject =>
  ({ id, name: id, thread: "k", visible: true, locked: false, trimAfter: false, stopAfter: false, stitch,
     paths: [{ closed, nodes: pts.map((p) => ({ p: p as Vec2 })) }] }) as DesignObject;
const run = (extra: object) => ({ ...(defaultStitch("running") as object), ...extra }) as DesignObject["stitch"];

// pg.1
{
  const base = (defaultStitch("running") as { length: number }).length;
  const fillOnly = [obj("F", defaultStitch("fill") as DesignObject["stitch"], [[0, 0], [5, 0], [5, 5], [0, 5]], true)];
  const triple = obj("T", run({ length: 3, repeats: 3 }), [[0, 0], [9, 0]], false);
  const bean = obj("B", run({ length: 2.8, beanRepeats: 2 }), [[0, 1], [9, 1]], false);
  const plain = obj("P", run({ length: 3.2 }), [[0, 2], [9, 2]], false);
  const later = obj("Q", run({ length: 1.5 }), [[0, 3], [9, 3]], false);
  check(passageLength([]) === base && passageLength(fillOnly) === base && passageLength([triple, bean, plain, later]) === 3.2 &&
    passageStitch([triple, bean, plain, later]) === plain.stitch,
    `pg.1 passageLength: base ${passageLength([])} without a plain straight stitch, ${passageLength([triple, bean, plain, later])} with a triple, a bean, then a plain one of 3.2`);
}

// pg.2
{
  const F1 = obj("F", defaultStitch("fill") as DesignObject["stitch"], [[16.7, 21.5], [30.7, 21.5], [30.7, 37.4], [16.7, 37.4]], true);
  // a column, not a fill: between two fills this near there is no passage (rev 2457)
  const X = obj("X", defaultStitch("satin") as DesignObject["stitch"], [[34, 24], [34, 31]], false);
  const L = obj("L", run({ length: 1.8 }), [[16, 45], [40, 45]], false);
  // and a letter of four columns: passages with a length, under them (one of no length leaves the design, board B189)
  const E = [[[50, 20], [50, 32]], [[50, 20], [58, 20]], [[50, 26], [57, 26]], [[50, 32], [58, 32]]].map((pts, i) => obj(`E${i}`, defaultStitch("satin") as DesignObject["stitch"], pts, false));
  const d0: StitchDocument = { ...emptyDoc(), threads: [K], objects: [F1, X, L, ...E] };
  const out = (stradaAAnswer(eng, { doc: d0, params: PROGRAM_SEARCH }) as unknown as { doc: StitchDocument }).doc;
  const rp = out.objects.filter((o) => /-rp\d+$/.test(o.id));
  const len = passageLength(d0.objects);
  check(len === 1.8 && rp.length > 0 && rp.every((o) => o.stitch.type === "running" && o.stitch.length === len),
    `pg.2 the passages written have the judge's length (${len} mm): ${rp.map((o) => `${o.id} ${o.stitch.type === "running" ? o.stitch.length : o.stitch.type}`).join(", ") || "no passage"}`);
}

done("passaggioGiudice");
