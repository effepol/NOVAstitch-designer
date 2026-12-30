// Module r: the design's values for «Ottimizza disegno» (rev 1987, 1989): fillMargin and thresholds.overMax
// r.1987.1 the design's values read: none = 1 and 1 (overMax from nova.optimizer.thresholds, rev 1989)
// r.1987.2 the metro and the net judge the pieces with the design's overMax (a piece of 0.9 mm: allowed with 1,
//          not with 0.5); the message says the limit
// r.1987.3 strada A reads them: a design without values = the same as 1 and 1 given; overMax 0.5 = over 0.5 given
// r.1987.4 strada A's margin under a later fill is the design's fillMargin (the passage's points under it at least
//          that far from its border)
// r.1999.1 strada A reads «Cucitura dritta fino a» of the design (machine.sewThrough): two columns 4 mm apart, a trim
//          between them with 3 mm (and with none, the same), straight stitch with 5 mm
// r.1993.1 the Machine section: the row of thresholds.overMax (default 1, advised 0.5–1.5) and fillMargin advised
//          0.8–1.5; the row writes overMax inside thresholds, the other thresholds kept, and strada A reads it
// r.2208.1 the panel has module r's three rows (fillMargin, thresholds.overMax, visitStep) and no longer
//          «Inizio e fine messi a mano», «Dopo una modifica», «Ordine dei colori» (strada A does not read them); a
//          file saved with them still reads them (params.ts)

import { check, done } from "../core/testkit";
import type { StitchDocument, DesignObject } from "../../types";
import { emptyDoc } from "../../store";
import { fillRect, planOf, run, satin } from "../font-creator/fontkit";
import { OVER_MAX, PRESET, PRESET_ID } from "./params";
import { overMaxOf, visitStepOf, paramsOf } from "./doc";
import { measurePlan } from "./planMeasure";
import { netSide, neverWorse } from "./maiPeggio";
import { stradaAText, type StradaAReport } from "./stradaAClient";
import { optimizeDesignA } from "./stradaA";
import { setLanguage } from "../core/i18n";
import { machineSettings, machineSettingValue, withSetting } from "../core/machineSettings";
import { registerOptimizerSettings } from "./install";

const RED = { id: "k1", name: "Rosso", color: "#cc0000", brand: "", code: "" };
const BLUE = { id: "k2", name: "Blu", color: "#0000cc", brand: "", code: "" };
const withValues = (d: StitchDocument, v: Record<string, unknown>): StitchDocument => ({ ...d, nova: { ...(d.nova ?? { schemaVersion: 1 }), optimizer: { ...(d.nova?.optimizer ?? {}), ...v } } as StitchDocument["nova"] });
// the standard's thresholds block (nsd.schema.json, Thresholds: all four required), overMax as given
const withOverMax = (d: StitchDocument, overMax: number) => withValues(d, { thresholds: { overMax, sightMax: 3, touch: 0.9, nodeTol: 0.01 } });
const json = (d: StitchDocument) => JSON.stringify(d.objects);

// r.1987.1
{
  check(OVER_MAX === 1 && PRESET.fillMargin === 1 && PRESET_ID.rev === 2, `r.1987.1 bases: fillMargin 1, overMax 1, preset unchanged (${JSON.stringify(PRESET_ID)})`);
  const d = emptyDoc();
  check(paramsOf(d).fillMargin === 1 && overMaxOf(d) === 1, "r.1987.1 a design without values: 1 and 1");
  check(paramsOf(withValues(d, { fillMargin: 2 })).fillMargin === 2 && overMaxOf(withOverMax(d, 0.5)) === 0.5, "r.1987.1 the design's values read");
  check(overMaxOf(withValues(d, { thresholds: { overMax: -1 } })) === 1 && overMaxOf(withValues(d, { overSewnMax: 0.5 })) === 1, "r.1987.1 a wrong overMax, or another key: the base");
}

// r.1987.2: a column 0.5 mm wide sewn, then a passage across it: the piece over it is about 0.9 mm (0.5 and the thread around)
{
  const doc: StitchDocument = { ...emptyDoc(), threads: [RED], objects: [satin("A", 0, 0, 10, 0, 0.5), run("x-rp1", [[5, -3], [5, 3]])].map((o) => ({ ...o, thread: "k1" })) };
  const plan = planOf(doc);
  const m1 = measurePlan(doc.objects, plan), m05 = measurePlan(doc.objects, plan, { overMax: 0.5 });
  const piece = Math.max(...m1.pieces.map((p) => p.length));
  check(piece > 0.5 && piece < 1, `r.1987.2 the piece over the column: ${piece.toFixed(2)} mm`);
  check(m1.overMax === 1 && m1.overNotAllowed === 0 && m1.overAllowed > 0, `r.1987.2 with 1 (none given): allowed (${m1.overAllowed.toFixed(2)} / ${m1.overNotAllowed.toFixed(2)})`);
  check(m05.overMax === 0.5 && m05.overNotAllowed > 0 && m05.overAllowed === 0, `r.1987.2 with 0.5: not allowed (${m05.overAllowed.toFixed(2)} / ${m05.overNotAllowed.toFixed(2)})`);
  const n1 = netSide(m1), n05 = netSide(m05);
  check(n1.pieces === 0 && n05.pieces === 1, `r.1987.2 the net counts the piece with the measure's limit (${n1.pieces}, ${n05.pieces})`);
  // the message: «oltre 1 mm» as before without a value, «oltre 0,5 mm» with 0.5
  setLanguage("it");
  const before = { ...n05, pieces: 2, piecesLen: 2 };
  const verdict = neverWorse(before, n05);
  const text = (overMax?: number) => stradaAText({ before, after: n05, verdict, overMax } as StradaAReport);
  check(text().includes("oltre 1 mm") && text(1).includes("oltre 1 mm"), `r.1987.2 message without a value: ${text()}`);
  check(text(0.5).includes("oltre 0,5 mm"), `r.1987.2 message with 0.5: ${text(0.5)}`);
  setLanguage("en");
  check(text(0.5).includes("beyond 0.5 mm"), `r.1987.2 message in English: ${text(0.5)}`);
}

// r.1987.3 and 4: two red columns 20 mm apart, a blue fill between them (sewn after): the red route passes under it
{
  const design = (): StitchDocument => ({
    ...emptyDoc(),
    threads: [RED, BLUE],
    objects: [satin("A", 0, 0, 10, 0, 2), satin("B", 0, 20, 10, 20, 2), fillRect("F", 0, 1.5, 10, 17, 0)].map((o) => ({ ...o, thread: o.id === "F" ? "k2" : "k1" })),
  });
  const P = { rounds: 3, tries: 8 };
  const none = optimizeDesignA(design(), P).doc, given = optimizeDesignA(design(), { ...P, over: 1, fillMargin: 1 }).doc;
  check(json(none) === json(given), "r.1987.3 a design without values: the same as 1 and 1 given");
  const half = optimizeDesignA(withOverMax(design(), 0.5), P).doc, halfGiven = optimizeDesignA(design(), { ...P, over: 0.5 }).doc;
  check(json(half) === json(halfGiven), "r.1987.3 thresholds.overMax 0.5 in the design: the same as over 0.5 given");
  // the passages' points under F (0..10 × 1.5..18.5): their least distance from F's border (none: Infinity)
  const depth = (objs: DesignObject[]) => {
    let m = Infinity;
    for (const o of objs) if (/-rp\d+$/.test(o.id)) for (const n of o.paths[0].nodes) { const [x, y] = n.p; if (x > 0 && x < 10 && y > 1.5 && y < 18.5) m = Math.min(m, x, 10 - x, y - 1.5, 18.5 - y); }
    return m;
  };
  const m1 = optimizeDesignA(withValues(design(), { fillMargin: 1 }), P).doc, m14 = optimizeDesignA(withValues(design(), { fillMargin: 1.4 }), P).doc;
  const d1 = depth(m1.objects), d14 = depth(m14.objects);
  check(Number.isFinite(d1) && Number.isFinite(d14), `r.1987.4 a passage under the later fill with both margins (${d1}, ${d14})`);
  check(d1 >= 1 - 1e-6 && d1 < 1.4 - 1e-6 && d14 >= 1.4 - 1e-6, `r.1987.4 under the later fill at least the design's margin (1: ${d1.toFixed(2)}, 1.4: ${d14.toFixed(2)})`);
}

// r.3025.1 «Distance between stops»: none and 1 the same route, 3 the same as 3 given; outside 1–5 the nearest
{
  const doc = (visitStep?: number) => withValues({ ...emptyDoc(), threads: [RED], objects: [satin("A", 0, 0, 30, 0, 3), satin("B", 14, 3, 14, 24, 3), satin("C", 14, 14, 30, 14, 3)].map((o) => ({ ...o, thread: "k1" })) }, visitStep === undefined ? {} : { visitStep });
  const P = { rounds: 3, tries: 8 }, route = (d: StitchDocument, more = {}) => json(optimizeDesignA(d, { ...P, ...more }).doc);
  check(route(doc()) === route(doc(1)) && route(doc(3)) === route(doc(), { step: 3 }), "r.3025.1 none is 1, and the design's value is the one of the search");
  check([doc(), doc(0.2), doc(2.5), doc(9)].map(visitStepOf).join() === "1,1,2.5,5", "r.3025.1 within 1 and 5 mm");
}

// r.1993.1
{
  const off = registerOptimizerSettings();
  const rows = machineSettings();
  const over = rows.find((e) => e.key === "thresholds.overMax");
  const margin = rows.find((e) => e.key === "fillMargin");
  check(over?.kind === "number" && over.default === 1 && over.advised?.join("–") === "0.5–1.5", `r.1993.1 the row of thresholds.overMax: default 1, advised 0.5–1.5 (${over?.kind === "number" ? `${over.default}, ${over.advised?.join("–")}` : "missing"})`);
  check(margin?.kind === "number" && margin.advised?.join("–") === "0.8–1.5", "r.1993.1 fillMargin advised 0.8–1.5");
  const o = withSetting({ thresholds: { overMax: 1, sightMax: 3, touch: 0.9, nodeTol: 0.01 } }, "thresholds.overMax", 0.6);
  check(o.thresholds?.overMax === 0.6 && o.thresholds?.sightMax === 3 && o.thresholds?.nodeTol === 0.01 && over !== undefined && machineSettingValue(over, o) === 0.6, `r.1993.1 the row writes thresholds.overMax, the other thresholds kept (${JSON.stringify(o.thresholds)})`);
  check(overMaxOf({ ...emptyDoc(), nova: { schemaVersion: 1, optimizer: o } } as StitchDocument) === 0.6, "r.1993.1 the value written is the one strada A, the net and planMeasure read");
  const mine = rows.filter((e) => e.module === "r").map((e) => e.key);
  check(mine.join() === "fillMargin,thresholds.overMax,visitStep" && !rows.some((e) => ["manualSE", "afterEdit", "colorOrder"].includes(e.key)), `r.2208.1 module r's rows in the panel: ${mine.join(", ")}`);
  const saved = paramsOf({ ...emptyDoc(), nova: { schemaVersion: 1, optimizer: { manualSE: "keep", afterEdit: "follow", colorOrder: "may" } } } as StitchDocument);
  check(saved.manualSE === "keep" && saved.afterEdit === "follow" && saved.colorOrder === "may", `r.2208.1 a file saved with them still reads them (${saved.manualSE}, ${saved.afterEdit}, ${saved.colorOrder})`);
  const kept = withSetting({ hiddenRuns: false, runLength: 2 }, "fillMargin", 2);
  check(kept.hiddenRuns === false && kept.runLength === 2 && kept.fillMargin === 2, "r.3058.1 a file with hiddenRuns and runLength keeps them when another row changes");
  off();
}

// r.1999.1
{
  const d0 = { ...emptyDoc(), threads: [RED], objects: [satin("A", 0, 0, 10, 0, 2), satin("B", 14, 0, 24, 0, 2)].map((o) => ({ ...o, thread: "k1" })) } as StitchDocument;
  const withSew = (v: number) => ({ ...d0, machine: { ...d0.machine, sewThrough: v } }) as StitchDocument;
  const kinds = (d: StitchDocument) => optimizeDesignA(d, { rounds: 3, tries: 4 }).threads.flatMap((t) => t.moves.map((m) => `${m.kind} ${m.w.toFixed(1)}`)).join(", ");
  const none = kinds(d0), three = kinds(withSew(3)), five = kinds(withSew(5));
  check(/trim 4\.0/.test(three) && none === three, `r.1999.1 with 3 mm (and none): a trim of 4 mm (${three}; none: ${none})`);
  // rev 2457: the way may start a row before the head (4.9 mm from node to node), the thread in sight is the same
  check(!/trim/.test(five) && /sight [45]\.\d/.test(five), `r.1999.1 with 5 mm: straight stitch over the 4 mm, no trim (${five})`);
}

done("r design values (rev 1987)");
