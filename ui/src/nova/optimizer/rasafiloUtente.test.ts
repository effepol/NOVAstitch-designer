// Module r: the user's «rasafilo dopo» and «stop dopo» on strada A (Signor Poletti, rev 2026–2038).
// - u.1 after the column's last visit no passage: the next object is a piece, not «-rpN»;
// - u.2 the piece before ends with its tie, the next one starts with its tie (rev 2026: at every trim, both ties);
// - u.3 on the engine's plan: the trim (or trim and stop) after the column, then a start tie, no stitch of a passage;
// - u.4 without the user's trim: the same design as before (the change touches only those columns).

import { check, done } from "../core/testkit";
import type { DesignObject, StitchDocument } from "../../types";
import { FLAG } from "../../types";
import { emptyDoc } from "../../store";
import { satin } from "../font-creator/fontkit";
import { StitchEngine } from "../../wasm/pkg/filum_wasm";
import { optimizeDesignAWith, planWith, type StradaAEngine } from "./stradaAEngine";

const eng = new StitchEngine() as unknown as StradaAEngine;
const RED = { id: "k1", name: "Rosso", color: "#cc0000", brand: "", code: "" };
const base = [satin("A", 0, 0, 10, 0, 2), satin("B", 10, 0, 10, 10, 2), satin("C", 0, 0, 0, 10, 2)].map((o) => ({ ...o, thread: "k1" }));
const P = { rounds: 150, tries: 400 };
const of = (o: DesignObject) => (o as { visitOf?: string }).visitOf ?? o.id;

for (const [what, field] of [["rasafilo", "trimAfter"], ["stop", "stopAfter"]] as const) {
  const doc: StitchDocument = { ...emptyDoc(), threads: [RED], objects: base.map((o) => (o.id === "B" ? { ...o, [field]: true } : o)) };
  const out = optimizeDesignAWith(eng, doc, P).doc.objects;
  const last = out.map(of).lastIndexOf("B");
  const next = out[last + 1];
  check(last >= 0 && (!next || !/-rp\d+$/.test(next.id)), `u.1 ${what}: after B's last visit no passage (${out.map((o) => o.id).join(" ")})`);
  check(["end", "both"].includes(out[last].ties ?? "") && (!next || ["start", "both"].includes(next.ties ?? "")), `u.2 ${what}: ties ${out[last].ties} / ${next?.ties}`);
  const plan = planWith(eng, { ...doc, objects: out });
  const bk = out.findIndex((_, j) => j === last);
  let i = plan.objects.lastIndexOf(bk);
  while (i + 1 < plan.flags.length && plan.objects[i + 1] === bk) i++;
  const after: number[] = [];
  for (let j = i + 1; j < plan.flags.length && after.length < 8; j++) after.push(plan.flags[j]);
  const cutAt = plan.flags.findIndex((f, j) => j > plan.objects.indexOf(bk) && plan.objects[j] === bk && !!(f & FLAG.TRIM));
  check(!next || (cutAt >= 0 && after.some((f) => !!(f & FLAG.TIE))), `u.3 ${what}: trim after B (${cutAt}), then a start tie (${after.join(",")})`);
}
const plain: StitchDocument = { ...emptyDoc(), threads: [RED], objects: base };
check(!optimizeDesignAWith(eng, plain, P).doc.objects.some((o) => o.ties === "end" && !o.trimAfter), "u.4 without the user's trim: no tie added");
done("rasafiloUtente");
