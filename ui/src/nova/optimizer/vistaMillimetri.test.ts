// Module r (board B58, rev 2457, human decision-maker): of a move, only the mm nothing covers are in sight. Before, a
// move with one uncovered point counted in sight whole, the part under a column too, and the search took a worse way.
// The case «nonottimizza»: three columns that a person sews in one thread, in every order they are drawn in: one trim
// (the last), no piece over the sewing. It takes two more: the piece of a column under a point is the one of its row
// (before, the nearest vertex), and a move found over the sewing in one walk is not forbidden in every walk after.

import { check, done } from "../core/testkit";
import type { DesignObject, StitchDocument } from "../../types";
import { emptyDoc } from "../../store";
import { defaultStitch } from "../../lib/geometry";
import "../font-creator/fontkit";
import { StitchEngine } from "../../wasm/pkg/filum_wasm";
import { priceMove } from "./stradaA";
import { stradaAAnswer, type StradaAEngine } from "./stradaAEngine";

// the price: a way of 6.87 mm with 0.94 mm in the open
const SIGHT = 100; // the price of a mm in sight (stradaA.ts, W.sight)
const near = (a: number, b: number) => Math.abs(a - b) < 1e-9;
const mv = { key: "a>b", w: 6.87, cov: null, vis: 0.94 };
check(near(priceMove(mv, new Set(), 1).cost, SIGHT * 0.94 + 6.87), "vm: the mm in the open at the price of the sight, the way at its length");
check(near(priceMove({ ...mv, vis: undefined }, new Set(), 1).cost, SIGHT * 6.87 + 6.87), "vm: nothing known of what covers it: all in the open");
check(near(priceMove(mv, new Set(), 1, new Map([["a>b", 1.53]])).cost, SIGHT * 1.53 + 6.87), "vm: what the judge found on the real line wins over the estimate");

const eng = new StitchEngine() as unknown as StradaAEngine;
const col = (id: string, width: number, nodes: DesignObject["paths"][0]["nodes"]): DesignObject =>
  ({ id, name: id, thread: "k", visible: true, locked: false, trimAfter: false, stopAfter: false,
     stitch: { ...defaultStitch("satin"), width, pullComp: 0, pullCompPct: 0, underlayAuto: false, centerWalk: false, contourUnderlay: false, zigzagUnderlay: false },
     paths: [{ closed: false, nodes }] }) as unknown as DesignObject;
const C = [
  col("S1", 6.2, [{ p: [34.12, 36.86] }, { p: [59.2, 30.24] }, { p: [70.78, 56.71] }]),
  col("S2", 6.8, [{ p: [42.94, 39.89] }, { p: [55.62, 58.91], o: [57.28, 58.36], i: [53.97, 59.46] }]),
  col("S3", 6.8, [{ p: [51.21, 26.94] }, { p: [69.68, 6.81] }]),
];
for (const o of [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]) {
  const e = emptyDoc();
  const d = { ...e, threads: [{ id: "k", name: "Nero", color: "#000000", brand: "", code: "" }], objects: o.map((k) => C[k]), machine: { ...e.machine, sewThrough: 3, trimDistance: 10 } } as StitchDocument;
  const { report } = stradaAAnswer(eng, { doc: d, params: { rounds: 60, tries: 100 } }) as unknown as { report: { verdict: { keep: string }; after: { trims: number; pieces: number } } };
  check(report.verdict.keep === "after" && report.after.trims === 1 && report.after.pieces === 0, `vm ${o.map((k) => k + 1).join(", ")}: ${report.verdict.keep}, ${report.after.trims} trim, ${report.after.pieces} pieces over the sewing`);
}
done("vistaMillimetri");
