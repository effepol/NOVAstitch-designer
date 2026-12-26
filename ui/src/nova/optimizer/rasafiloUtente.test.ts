// Module r: the user's «rasafilo dopo» and «stop dopo» on strada A (Signor Poletti, rev 2026–2038).
// - u.1 after the column's last visit no passage: the next object is a piece, not «-rpN»;
// - u.2 the piece before ends with its tie, the next one starts with its tie (rev 2026: at every trim, both ties);
// - u.3 on the engine's plan: the trim (or trim and stop) after the column, then a start tie, no stitch of a passage;
// - u.4 without the user's trim: the same design as before (the change touches only those columns);
// - u.5 rev 2047: a column visited more than once (the spine of an «E») keeps the user's trim and forced tie on
//   its LAST visit only; its other visits have none (the engine applies them at the last one alone).

// - u.6 a stop is a boundary: what is drawn before it is sewn before it, the rest after it.

import { check, done } from "../core/testkit";
import type { DesignObject, StitchDocument } from "../../types";
import { FLAG } from "../../types";
import { emptyDoc } from "../../store";
import { satin } from "../font-creator/fontkit";
import { optimizerEngine } from "./optimizerEngine";
import { optimizeDesignAWith, planWith } from "./stradaAEngine";
import { PROGRAM_SEARCH } from "./params";

const eng = optimizerEngine();
const RED = { id: "k1", name: "Rosso", color: "#cc0000", brand: "", code: "" };
const base = [satin("A", 0, 0, 10, 0, 2), satin("B", 10, 0, 10, 10, 2), satin("C", 0, 0, 0, 10, 2)].map((o) => ({ ...o, thread: "k1" }));
const P = PROGRAM_SEARCH;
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
{
  const E = [satin("S", 0, 0, 0, 20, 2), satin("T1", 0, 0, 8, 0, 2), satin("T2", 0, 10, 8, 10, 2), satin("T3", 0, 20, 8, 20, 2)];
  for (const [what, flags] of [["rasafilo e fermatura forzata", { trimAfter: true, forceLock: true }], ["fermatura forzata", { forceLock: true }]] as const) {
    const doc: StitchDocument = { ...emptyDoc(), threads: [RED], objects: E.map((o) => ({ ...o, thread: "k1", ...flags })) };
    const out = optimizeDesignAWith(eng, doc, P).doc.objects;
    const visits = out.filter((o) => (o as { visitOf?: string }).visitOf);
    const many = [...new Set(visits.map(of))].filter((id) => visits.filter((o) => of(o) === id).length > 1);
    const bad = visits.filter((o, i) => visits.slice(i + 1).some((x) => of(x) === of(o)) && (o.trimAfter || o.stopAfter || o.forceLock));
    const lastOk = visits.filter((o, i) => !visits.slice(i + 1).some((x) => of(x) === of(o))).every((o) => Object.entries(flags).every(([k, v]) => (o as unknown as Record<string, unknown>)[k] === v));
    check(many.length > 0 && !bad.length && lastOk, `u.5 ${what}: only the last visit carries it (${visits.map((o) => `${o.id}${o.trimAfter ? "T" : ""}${o.stopAfter ? "S" : ""}${o.forceLock ? "F" : ""}`).join(" ")})`);
  }
  // a stop on every piece: a boundary after each, so all are sewn whole, once, as drawn, each with its own stop
  const doc: StitchDocument = { ...emptyDoc(), threads: [RED], objects: E.map((o) => ({ ...o, thread: "k1", stopAfter: true })) };
  const got = optimizeDesignAWith(eng, doc, P).doc.objects.filter((o) => o.stitch.type === "satin").map((o) => `${of(o)}${o.stopAfter ? "S" : ""}`).join(" ");
  check(got === "SS T1S T2S T3S", `u.5 stop on every piece: each sewn once, in its place (${got})`);
}

{
  // the four bars of an «E» and a column beside it: whatever piece the stop is on, the route keeps to its side
  const E = [satin("S", 0, 0, 0, 20, 2), satin("T1", 0, 0, 8, 0, 2), satin("T2", 0, 10, 8, 10, 2), satin("T3", 0, 20, 8, 20, 2), satin("F", 8, 20, 8, 0, 2)].map((o) => ({ ...o, thread: "k1" }));
  for (const at of ["S", "T1", "T2", "T3"]) {
    const doc: StitchDocument = { ...emptyDoc(), threads: [RED], objects: E.map((o) => (o.id === at ? { ...o, stopAfter: true } : o)) };
    const out = optimizeDesignAWith(eng, doc, P).doc.objects, k = out.findIndex((o) => o.stopAfter), i = E.findIndex((o) => o.id === at);
    const sewn = (l: DesignObject[]) => [...new Set(l.filter((o) => o.stitch.type === "satin").map(of))].sort().join(" ");
    const want = (l: { id: string }[]) => l.map((o) => o.id).sort().join(" ");
    check(out.filter((o) => o.stopAfter).length === 1 && sewn(out.slice(0, k + 1)) === want(E.slice(0, i + 1)) && sewn(out.slice(k + 1)) === want(E.slice(i + 1)), `u.6 a stop on ${at}: ${sewn(out.slice(0, k + 1))} | ${sewn(out.slice(k + 1))}`);
  }
}

done("rasafiloUtente");
