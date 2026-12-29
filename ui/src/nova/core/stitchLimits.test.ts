// The one table of stitch limits (module 0 for module p, the human decision-maker, 05/12): Filum's stitch panel
// (components/Dock.tsx, StitchOptions) takes every range from it, the assistant's bridge checks values
// against it. 1: the table holds the panel's ranges of 05/12 (the panel does not change); 2: the panel
// has no range of its own left; 3: values out of their limits are refused with a code, the field and
// the reason, in Italian and English.

import { check, done } from "./testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { defaultStitch } from "../../lib/geometry";
import type { StitchParams } from "../../types";
import { setLanguage } from "./i18n";
import { checkStitchPatch, panelRange, stitchLimit, stitchLimitFields, type StitchKind } from "./stitchLimits";

// 1 the panel's ranges of 05/12 (min, max, step in the panel's numbers; null: none), from Dock.tsx before the table
type Row = [StitchKind, string, number | null, number | null, number, object?];
const PANEL: Row[] = [
  ["fill", "meanderScale", 25, 400, 5, { meanderTile: "x" }],
  ["fill", "meanderScale", 1, 10, 0.1],
  ["fill", "meanderAspect", 25, 400, 5],
  ["fill", "smoothness", 0, 1, 0.05],
  ["fill", "meanderZigzag", 0.2, 6, 0.1],
  ["fill", "meanderZigzagWidth", 0.3, 10, 0.25],
  ["fill", "angle", -90, 90, 1],
  ["fill", "curve", 0, 100, 5],
  ["fill", "rowSpacing", 0.15, 1.2, 0.01, { method: "tatami" }],
  ["fill", "rowSpacing", 0.15, 4, 0.01, { method: "hilbert" }],
  ["fill", "rowSpacing", 0.15, 4, 0.01, { method: "stipple" }],
  ["fill", "maxStitchLength", 1, 7, 0.1],
  ["fill", "randomLength", 1, 90, 5],
  ["fill", "travelLength", 1, 6, 0.5],
  ["fill", "gapFillRows", 0, 10, 2],
  ["fill", "crossThreads", 1, 5, 2],
  ["fill", "repeats", 1, 5, 1],
  ["fill", "beanRepeats", 0, 6, 2],
  ["fill", "carveSize", 1, 40, 0.5],
  ["fill", "crossSize", 1, 8, 0.1],
  ["fill", "crossSizeY", 0.8, 12, 0.1],
  ["fill", "crossCoverage", 10, 100, 5],
  ["fill", "crossMaxLength", 0, 20, 0.5],
  ["fill", "staggers", 1, 12, 1],
  ["fill", "endRowSpacing", 0, null, 0.05],
  ["fill", "pullComp", null, null, 0.05],
  ["fill", "pullCompPct", 0, 30, 1],
  ["fill", "center.0", 0, 1, 0.05],
  ["fill", "center.1", 0, 1, 0.05],
  ["fill", "underlayStitchLength", 1, 6, 0.5],
  ["fill", "underlayAngle", null, null, 15],
  ["fill", "underlaySpacing", 0.3, null, 0.1],
  ["fill", "underlayInset", 0, null, 0.1],
  ["satin", "width", 0.5, 12, 0.1],
  ["satin", "spacing", 0.2, 2, 0.01],
  ["satin", "pullComp", null, null, 0.05],
  ["satin", "pullCompPct", null, null, 5],
  ["satin", "maxStitchLength", 0, null, 0.5],
  ["satin", "shortStitchInset", 0, 90, 5],
  ["satin", "shortStitchDistance", 0, 2, 0.05],
  ["satin", "pushComp", 0, 3, 0.1],
  ["satin", "splitJitter", 0, 100, 5],
  ["satin", "splitMinLength", 0.5, 3, 0.5, { maxStitchLength: 3 }],
  ["satin", "randomWider", 0, 50, 5],
  ["satin", "randomNarrower", 0, 50, 5],
  ["satin", "randomSpacing", 0, 100, 5],
  ["satin", "centerWalkRepeats", 2, 8, 2],
  ["satin", "centerWalkPosition", 0, 100, 5],
  ["satin", "underlayStitchLength", 1, 6, 0.5],
  ["satin", "contourInset", 0, null, 0.1],
  ["satin", "contourInsetPct", 0, 45, 5],
  ["satin", "zigzagUnderlaySpacing", 0.5, null, 0.25],
  ["satin", "zigzagUnderlayInset", 0, null, 0.1],
  ["satin", "zigzagInsetPct", 0, 45, 5],
  ["satin", "zigzagUnderlayMaxStitch", 0, 10, 0.5],
  ["running", "zigzag.width", 0.5, 8, 0.1],
  ["running", "zigzag.spacing", 0.2, 4, 0.05],
  ["running", "zigzag.angle", -89, 89, 1],
  ["running", "zigzag.pullComp", -1, 2, 0.05],
  ["running", "repeats", 1, 9, 1],
  ["running", "length", 0.5, 6, 0.1],
  ["running", "tolerance", 0.01, null, 0.05],
  ["running", "beanRepeats", 0, 8, 2],
  ["running", "randomLength", 1, 90, 5],
  ["running", "stem.width", 0.2, 3, 0.1],
  ["running", "motif.size", 1.5, 15, 0.5],
  ["applique", "placementLength", 1, 4, 0.1],
  ["applique", "tackdownInset", 0, 3, 0.05],
  ["applique", "tackdownWidth", 0.5, 4, 0.1],
  ["applique", "tackdownSpacing", 0.4, 4, 0.1],
  ["applique", "coverWidth", 1, 8, 0.1],
  ["applique", "coverSpacing", 0.2, 2.5, 0.05],
  ["applique", "coverOffset", -2, 2, 0.05],
  ["applique", "pullComp", null, null, 0.05],
  ["manual", "maxLength", 0, 12, 0.5],
];
let same = 0;
for (const [type, field, min, max, step, st] of PANEL) {
  const r = panelRange(type, field, st ?? {});
  const ok = (r.min ?? null) === min && (r.max ?? null) === max && r.step === step;
  if (!ok) check(false, `1 ${type}.${field}: ${JSON.stringify(r)}, the panel had ${min}–${max} step ${step}`);
  else same++;
}
check(same === PANEL.length, `1 the table holds the panel's ${PANEL.length} ranges of 05/12`);
const listed = new Set(PANEL.map(([type, field]) => `${type}.${field}`));
const fields = (["fill", "satin", "running", "applique", "manual"] as StitchKind[]).flatMap((type) => stitchLimitFields(type).map((f) => `${type}.${f}`));
check(fields.length === listed.size && fields.every((f) => listed.has(f)), "and nothing more: every value of the table is one of the panel's");

// 2 the panel takes its ranges from the table
const root = path.resolve(process.cwd(), "..");
const dock = readFileSync(path.join(root, "ui/src/components/Dock.tsx"), "utf8");
const section = dock.slice(dock.indexOf("function StitchOptions("), dock.indexOf("function MultiProperties("));
const fieldsOf = section
  .split("\n")
  .filter((l) => /<(Num|Slider)\b/.test(l))
  .map((l) => l.trim());
const own = fieldsOf.filter((l) => /\s(min|max|step)=\{/.test(l));
check(own.length === 0, `2 no value of the stitch panel has a range of its own (${own.length}: ${own.slice(0, 2).join(" | ")})`);
const used = [...section.matchAll(/\blim\("([^"]+)"\)/g)].map((m) => m[1]);
check(used.length === fieldsOf.length, `every field of the stitch panel reads the table (${used.length} of ${fieldsOf.length})`);
check(/const lim = \(field: string\) => panelRange\(st\.type, field, st\);/.test(section), "for the stitch it shows (its type and its values)");
const random = dock.slice(dock.indexOf("function RandomLength("), dock.indexOf("function RippleSection("));
check(/<Num value=\{value\} \{\.\.\.panelRange\("fill", "randomLength"\)\}/.test(random) && !/\s(min|max|step)=\{/.test(random), "the random length too");
check(
  used.every((f) => (["fill", "satin", "running", "applique", "manual"] as StitchKind[]).some((type) => stitchLimitFields(type).includes(f))),
  "every field the panel names is in the table",
);

// 3 checking values (the assistant's bridge)
const fill = { ...defaultStitch("fill"), method: "tatami" } as StitchParams;
const satin = defaultStitch("satin");
const running = defaultStitch("running");
setLanguage("it");
check(checkStitchPatch(fill, { rowSpacing: 0.4 }).ok, "3 a value inside its limits passes");
const big = checkStitchPatch(fill, { rowSpacing: 2 });
check(!big.ok && big.code === "out_of_range" && big.field === "rowSpacing" && big.reason === "rowSpacing: 2 mm è sopra il massimo, 1.2 mm", `above the maximum: code, field, reason (${!big.ok && big.reason})`);
check(checkStitchPatch({ ...fill, method: "hilbert" } as StitchParams, { rowSpacing: 2 }).ok, "the maximum of the stitch it applies to (hilbert: 4 mm)");
check(checkStitchPatch(fill, { method: "hilbert", rowSpacing: 2 }).ok, "with the method changed in the same change");
const small = checkStitchPatch(satin, { width: 0.2 });
check(!small.ok && small.code === "out_of_range" && small.field === "width" && small.reason === "width: 0.2 mm è sotto il minimo, 0.5 mm", "below the minimum");
const even = checkStitchPatch(fill, { gapFillRows: 3 });
check(!even.ok && even.code === "not_whole" && even.reason === "gapFillRows: 3 deve essere un numero pari", "an even count");
const odd = checkStitchPatch(fill, { crossThreads: 2 });
check(!odd.ok && odd.code === "not_whole" && odd.field === "crossThreads", "an odd count");
const whole = checkStitchPatch(running, { repeats: 1.5 });
check(!whole.ok && whole.code === "not_whole", "a whole count");
const nan = checkStitchPatch(satin, { width: "wide" });
check(!nan.ok && nan.code === "not_a_number" && nan.reason === "width: «wide» non è un numero", "not a number");
const centre = checkStitchPatch(fill, { center: [0.5, 1.2] });
check(!centre.ok && centre.field === "center.1", "the centre, point by point");
const zig = checkStitchPatch(running, { zigzag: { width: 9, spacing: 0.4, angle: 0, pullComp: 0 } });
check(!zig.ok && zig.field === "zigzag.width", "nested values (zigzag), field by field");
const pct = checkStitchPatch(fill, { pullCompPct: 0.5 });
check(!pct.ok && pct.reason === "pullCompPct: 0.5 è sopra il massimo, 0.3", "a ratio in the design's units (0–1, the panel shows 0–30 %)");
check(!checkStitchPatch(fill, { type: "satin", width: 13 }).ok && checkStitchPatch(fill, { type: "satin", width: 3 }).ok, "a change of type is checked against the new type");
check(checkStitchPatch(fill, { pullComp: 5, fillPattern: "x" }).ok, "values without a limit pass, as in the panel");
const split = checkStitchPatch({ ...satin, maxStitchLength: 3 } as StitchParams, { splitMinLength: 4 });
check(!split.ok && split.field === "splitMinLength", "a limit that follows another value (split minimum ≤ longest stitch)");
setLanguage("en");
const en = checkStitchPatch(satin, { width: 13 });
check(!en.ok && en.reason === "width: 13 mm is above the maximum, 12 mm", "the reason in English");
check(stitchLimit("fill", "angle")?.unit === "deg" && stitchLimit("fill", "pullCompPct")?.unit === "ratio" && stitchLimit("fill", "nothing") === undefined, "units for the bridge; an unknown field has no limit");
setLanguage("it");

done("stitchLimits");
