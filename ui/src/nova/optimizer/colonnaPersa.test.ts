// Module r, rev 2551: a column never goes. A small bent satin of a letter's «s» (Amitaclo at 0.7, its paths): the engine
// reads both ends of its centre line on one row, its only visit was left out as empty and the column was not sewn; the net
// saw it and kept the design as it was, with all its trims.
// - cp.1 alone, and with a column before and after it, it is sewn once, whole;
// - cp.2 nothing of it is missing (unsewn), so the net judges the route on its numbers.

import { check, done } from "../core/testkit";
import type { DesignObject, StitchDocument, SubPath } from "../../types";
import { emptyDoc } from "../../store";
import { satin } from "../font-creator/fontkit";
import { optimizerEngine } from "./optimizerEngine";
import { unsewn } from "./planMeasure";
import { optimizeDesignAWith, planWith, stradaAAnswer } from "./stradaAEngine";

const eng = optimizerEngine();
const paths = [{"closed": false, "nodes": [{"p": [25.987, -8.668], "o": [26.518, -9.358]}, {"p": [26.705, -11.197], "i": [27.274, -10.321], "o": [25.925, -11.955]}, {"p": [23.974, -10.628], "i": [24.337, -11.72], "o": [23.651, -9.75]}, {"p": [24.085, -7.861], "i": [23.709, -8.714]}]}, {"closed": false, "nodes": [{"p": [25.351, -9.357], "o": [25.597, -9.684]}, {"p": [25.885, -10.543], "i": [26.188, -10.103], "o": [25.602, -10.832]}, {"p": [25.068, -10.235], "i": [24.967, -10.732], "o": [24.946, -9.353]}, {"p": [26.331, -8.324], "i": [25.848, -8.908], "o": [26.538, -8.117]}, {"p": [26.952, -7.703], "i": [26.745, -7.91]}]}, {"closed": false, "nodes": [{"p": [25.539, -12.258], "o": [25.539, -11.651]}, {"p": [25.539, -10.437], "i": [25.539, -11.044]}]}] as unknown as SubPath[];
const bent: DesignObject = { ...satin("bent", 0, 0, 1, 0, 1), paths };
const docOf = (objects: DesignObject[]): StitchDocument => ({ ...emptyDoc(), threads: [{ id: "t", name: "", color: "#000000", brand: "", code: "" }], objects: objects.map((o) => ({ ...o, thread: "t" })) }) as StitchDocument;
for (const [name, doc] of [["alone", docOf([bent])], ["between two", docOf([satin("a", 10, -8, 20, -8, 2), bent, satin("b", 30, -8, 40, -8, 2)])]] as const) {
  const r = optimizeDesignAWith(eng, doc, {}).doc, mine = r.objects.filter((o) => (o.visitOf ?? o.id) === "bent");
  const lost = unsewn({ objects: doc.objects, plan: planWith(eng, doc) }, { objects: r.objects, plan: planWith(eng, r) }).filter((x) => x.missing);
  check(mine.length === 1, `cp.1 ${name}: sewn by ${mine.length} (${r.objects.map((o) => o.id).join(" ")})`);
  check(!lost.length && !stradaAAnswer(eng, { doc }).report.verdict.reds.length, `cp.2 ${name}: missing ${lost.map((x) => `${x.name} ${x.lost.length}/${x.points}`).join() || "nothing"}`);
}
done("colonnaPersa");
