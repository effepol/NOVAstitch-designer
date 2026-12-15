// Rev 2197, defect 3 (module r): a move between two columns is priced and counted between their rails, where the needle
// leaves one and enters the other, not between their centres. Two parallel columns 2 mm wide, 1.6 mm apart: centres
// 3.6 mm apart (beyond «Cucitura dritta fino a», 3 mm), rails 1.6 mm (within it, rev 1980: a move, no trim).
// - bm.1 the move between them is counted 1.6 mm (before: 3.6 mm, the centres), one trim (the colour's last);
// - bm.2 the real plan: no trim between the two columns.
import { check, done } from "../core/testkit";
import type { DesignObject, PlanData, StitchDocument } from "../../types";
import { FLAG } from "../../types";
import { emptyDoc } from "../../store";
import { defaultStitch } from "../../lib/geometry";
import "../font-creator/fontkit";
import { StitchEngine } from "../../wasm/pkg/filum_wasm";
import { optimizeDesignAWith, planWith, type StradaAEngine } from "./stradaAEngine";

const eng = new StitchEngine() as unknown as StradaAEngine;
const K = { id: "k", name: "Nero", color: "#000000", brand: "", code: "" };
const col = (id: string, x0: number): DesignObject => ({ id, name: id, thread: "k", visible: true, locked: false, trimAfter: false, stopAfter: false,
  stitch: { ...defaultStitch("satin"), width: 2 } as DesignObject["stitch"],
  paths: [{ closed: false, nodes: [{ p: [x0, 0] }, { p: [x0, 10] }] }, { closed: false, nodes: [{ p: [x0 + 2, 0] }, { p: [x0 + 2, 10] }] }] }) as DesignObject;
const D0: StitchDocument = { ...emptyDoc(), threads: [K], objects: [col("A", 0), col("B", 3.6)] };
const res = optimizeDesignAWith(eng, D0, { rounds: 150, tries: 400 });
const th = res.threads[0], mv = th.moves.filter((m) => m.kind !== "trim");
const between = mv.filter((m) => Math.abs(m.a[0] - m.b[0]) > 2);
check(between.length >= 1 && between.every((m) => Math.abs(m.w - 1.6) < 0.05) && th.tot.trims === 1, `bm.1 the move between the columns: ${between.map((m) => m.w.toFixed(2)).join(" ") || "none"} mm (rails 1.6, centres 3.6), trims ${th.tot.trims}`);
const pa: PlanData = planWith(eng, res.doc);
const end = pa.flags.findIndex((f) => !!(f & FLAG.END)), trims = pa.flags.filter((f, i) => !!(f & FLAG.TRIM) && i < end - 1).length;
check(trims === 0, `bm.2 the real plan: trims between objects ${trims} (${res.doc.objects.map((o) => o.id).join(" ")})`);

done("binariMossa");
