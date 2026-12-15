// Rev 2197, defect 3 (module r; plan a, rev 2211): a move between two columns is priced and counted where the needle
// really passes, the engine's own points (endsOf: one plan per thread with the visits): from the last row of the visit
// it leaves to the first stitch of the visit it enters. Two parallel columns 2 mm wide, 1.6 mm apart: centres 3.6 mm
// apart (beyond «Cucitura dritta fino a», 3 mm), rails 1.6 mm (within it, rev 1980: a move, no trim).
// - bv.1 each move between the two columns is counted as the real plan sews it: from the last stitch of the visit
//   before to the first stitch of the visit after (before: 3.6 mm, the centres);
// - bv.2 the real plan: no trim between the two columns;
// - bv.3 rev 2130/2131: the first visit of a column from its head (underlay «column») enters on the rail where its
//   underlay starts, not on the centre: the move into it is counted to there (before, rev 2071: to the centre).
import { check, done } from "../core/testkit";
import type { DesignObject, PlanData, StitchDocument, Vec2 } from "../../types";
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
const pa: PlanData = planWith(eng, res.doc);
const objs = res.doc.objects;
const colOf = (k: number) => { const o = objs[k] as DesignObject & { visitOf?: string }; return o?.visitOf ?? null; };
const SKIP = FLAG.COMMANDS | FLAG.TIE | FLAG.TRAVEL;
// the real ways between visits of two different columns: from the last stitch of one to the first of the other
const ways: { from: string; to: string; len: number; first: boolean; entry: Vec2 }[] = [];
{
  let lastCol: string | null = null, at: Vec2 | null = null, len = 0;
  const seen = new Set<string>();
  for (let i = 0; i < pa.flags.length; i++) {
    if (pa.flags[i] & SKIP) continue;
    const q: Vec2 = [pa.coords[2 * i], pa.coords[2 * i + 1]], c = colOf(pa.objects[i]);
    if (c && c === lastCol) { at = q; len = 0; continue; }
    if (at) len += Math.hypot(q[0] - at[0], q[1] - at[1]);
    if (c && lastCol && c !== lastCol) ways.push({ from: lastCol, to: c, len, first: !seen.has(c), entry: q });
    if (c) { seen.add(c); lastCol = c; len = 0; }
    at = q;
  }
}
const between = mv.filter((m) => Math.abs(m.a[0] - m.b[0]) > 2);
const counted = between.map((m) => m.w).sort((a, b) => a - b), real = ways.map((w) => w.len).sort((a, b) => a - b);
check(between.length >= 1 && counted.length === real.length && counted.every((w, k) => Math.abs(w - real[k]) < 0.05),
  `bv.1 the moves between the columns counted ${counted.map((w) => w.toFixed(2)).join(" ") || "none"} mm, the real plan ${real.map((w) => w.toFixed(2)).join(" ")} mm (centres 3.6)`);
const end = pa.flags.findIndex((f) => !!(f & FLAG.END)), trims = pa.flags.filter((f, i) => !!(f & FLAG.TRIM) && i < end - 1).length;
check(trims === 0, `bv.2 the real plan: trims between objects ${trims} (${objs.map((o) => o.id).join(" ")})`);
const firstIn = ways.find((w) => w.first);
const onRail = !!firstIn && Math.min(Math.abs(firstIn.entry[0] - 3.6), Math.abs(firstIn.entry[0] - 5.6)) < 0.35 && (firstIn.entry[1] < 0.5 || firstIn.entry[1] > 9.5);
check(!!firstIn && onRail && between.some((m) => Math.abs(m.w - firstIn.len) < 0.05),
  `bv.3 the first visit of ${firstIn?.to ?? "?"} from its head enters on the rail (${firstIn ? firstIn.entry.map((x) => x.toFixed(2)).join(", ") : "none"}; centre x 4.6), the move into it counted ${firstIn ? firstIn.len.toFixed(2) : "?"} mm: ${between.map((m) => m.w.toFixed(2)).join(" ")}`);

done("binariVeri");
