// Module q (B53, rev 2509): the ranges of «Casuale» written null by another
// program, and the sequences written as empty lists, are fields that are not
// there: the same panel, the same choice in use, the same «Satin too wide», the
// same stitches.

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { check, done } from "../core/testkit";
import { setLanguage } from "../core/i18n";
import { computeIssues } from "../../lib/issues";
import type { DesignObject } from "../../types";
import type { Preset } from "../preset-files/types";
import { design, fill, fingerprint, obj, satin, square } from "../sequence/corpus";
import { fullPlan } from "../sequence/dst";
import { withVariety } from "../variety-creator/apply";
import { hasVariety } from "../variety-creator/mine";
import { itemsFor } from "../variety-window/items";
import { installVarieties } from "./install";
import { VarietyFields } from "./Panel";
import { baseVarieties, NORMAL_ID, patchObject, PATTERN_KEYS, RANGE_KEYS, setVarietyList, varietyInUse, varietyPatch, type VarietyKind } from "./varieties";

setLanguage("it");
const off = installVarieties();
setVarietyList(baseVarieties());
const sewn = (o: DesignObject) => fingerprint(fullPlan(design([o])));
const panel = (o: DesignObject) => renderToStaticMarkup(createElement(VarietyFields, { o, targets: [o.id], up: () => {}, live: () => {}, begin: () => {} }));
const used = (o: DesignObject) => itemsFor(o, "it").filter((i) => i.on).map((i) => i.key).join();
const issues = (o: DesignObject) => {
  const doc = design([o]);
  return JSON.stringify(computeIssues(doc, fullPlan(doc)).map((i) => [i.title, i.detail, i.fix?.label]));
};
const wrote = (o: DesignObject, extra: object): DesignObject => ({ ...o, stitch: { ...o.stitch, ...extra } as DesignObject["stitch"] });
const line = [{ closed: false, nodes: [{ p: [20, 60] as [number, number] }, { p: [60, 60] as [number, number] }] }];

for (const kind of ["tatami", "satin"] as VarietyKind[]) {
  const plain = kind === "tatami" ? obj("o", fill("tatami"), [square(10, 10, 40)]) : obj("o", satin({ width: 12, maxStitchLength: 0 }), line);
  const v = baseVarieties().find((x) => x.type === kind && x.values[PATTERN_KEYS[kind][0]] && x.values[PATTERN_KEYS[kind][1]])!;
  const lengthsOnly = patchObject(plain, { ...varietyPatch(kind, v), [PATTERN_KEYS[kind][1]]: undefined });
  const own: Preset = { type: "variety", id: "3f0c2a4e-0000-4000-8000-000000000001", rev: 1, name: "Mia", data: { type: kind === "tatami" ? "fill" : "satin", ...v.values } as Preset["data"] };
  const [a, b] = RANGE_KEYS[kind];
  const cases: [string, DesignObject, object][] = [
    ...[plain, patchObject(plain, varietyPatch(kind, v))].flatMap((o, i): [string, DesignObject, object][] =>
      [{ [a]: null }, { [b]: null }, { [a]: null, [b]: null }].map((x) => [`${i ? v.id : "Normale"}, ${Object.keys(x).join(" and ")} null`, o, x])),
    ["Normale, empty sequences", plain, Object.fromEntries(PATTERN_KEYS[kind].map((k) => [k, []]))],
    ["lengths alone, an empty sequence of shifts", lengthsOnly, { [PATTERN_KEYS[kind][1]]: [] }],
  ];
  for (const [name, absent, x] of cases) {
    const there = wrote(absent, x);
    check(panel(there) === panel(absent) && used(there) === used(absent) && varietyInUse(there.stitch, kind) === varietyInUse(absent.stitch, kind), `${kind}, ${name}: the same panel (${varietyInUse(there.stitch, kind)})`);
    check(sewn(there) === sewn(absent) && issues(there) === issues(absent), `${kind}, ${name}: the same stitches and the same warnings`);
  }
  const nulls = wrote(plain, { [a]: null, [b]: null });
  check(varietyInUse(nulls.stitch, kind) === NORMAL_ID && patchObject(nulls, varietyPatch(kind, null)) === nulls, `${kind}: «Normale» is in use, and choosing it again changes nothing`);
  for (const [name, x] of [["null", { [a]: null, [b]: null }], ["empty lists", { [PATTERN_KEYS[kind][1]]: [], [a]: null }]] as const) {
    const data = name === "null" ? own.data : ({ type: own.data.type, [PATTERN_KEYS[kind][0]]: v.values[PATTERN_KEYS[kind][0]] } as Preset["data"]);
    for (const ref of [undefined, { id: own.id, rev: 1 }]) {
      const mine = wrote(withVariety(plain, data, ref), x);
      check(hasVariety(mine, { ...own, data }) && !hasVariety(nulls, { ...own, data }) && withVariety(mine, data, ref) === mine, `${kind}, ${name}: one of the person's own is recognised${ref ? ", saved" : ""}, and choosing it again changes nothing`);
    }
  }
}
const wide = obj("o", satin({ width: 12, maxStitchLength: 0 }), line);
check(/Satin troppo largo/.test(issues(wide)) && /Dividi a 7 mm/.test(issues(wrote(wide, { splitLengthRange: null, splitLengthPattern: [] }))), "12 mm without a variety: the warning, with its button, also with the fields written null");
off();
done("fields written null");
