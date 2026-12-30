// NOVAstitch (module m, board B176–B178, decided by the human decision-maker): a lettering's letters say the thread
// their font was drawn for (`nova.sewnFor`, from `font.threads[].weight` and `nova.yarn`). The engine sews their
// spacing by the chosen thread's factor over that thread's, never above 1: a font drawn for No. 75 at 0.30 sews
// 0.30 with No. 75, 0.28 with Serafil, 0.30 with No. 60 and No. 40; a thread heavier than No. 40 (No. 30, No. 12)
// widens it as today (B183). A font that does not say its thread: as before.
// Tests m.sewnfor.1–7.

import { check, done } from "./testkit";
import type { DesignObject, StitchDocument, Thread, Vec2 } from "../../types";
import { emptyDoc } from "../../store";
import { satin } from "../font-creator/fontkit";
import { letteringFont, readFontFile } from "../font-creator/nsdFont";
import { DEFAULT_TEXT, layoutLettering, type TextSpec } from "../../lib/text";
import { fullPlan, sewnSpacing } from "../sequence/dst";
import { readProject } from "../format/read";
import { nsdText } from "../format/serialize";
import { setObjectsChoice } from "./threadWeight";
import Ajv2020 from "ajv/dist/2020";
import { readFileSync } from "node:fs";
import path from "node:path";
import { optimizerEngine } from "../optimizer/optimizerEngine";
import { stradaAAnswer } from "../optimizer/stradaAEngine";
import { PROGRAM_SEARCH } from "../optimizer/params";

const SERAFIL = { id: "serafil-200-2", densityScale: 0.467 };
const enc = new TextEncoder();
const column = (a: Vec2, b: Vec2) => ({ ...satin("p", a[0], a[1], b[0], b[1], 3), thread: "filo" });
/** A font of two letters, drawn for the thread `drawn` (its `font.threads[0]`). */
const fontOf = (key: string, drawn: Partial<Thread>) =>
  letteringFont(readFontFile(enc.encode(JSON.stringify({
    version: 1, content: "font", name: "x", threads: [], objects: [],
    font: { id: `org.example.${key}`, rev: 1, name: key, capHeight: 10, minScale: 0.5, maxScale: 2, space: 4, direction: "ltr", threads: [{ id: "filo", name: "", color: "#cc0000", ...drawn }], glyphs: [..."ab"].map((name) => ({ name, advance: 8, objects: [column([2, 0], [2, -20])] })) },
    nova: { schemaVersion: 1, app: { name: "x", version: "1" } },
  }))), `nsd:${key}`);
const spec = (font: string, size = 10) => ({ ...DEFAULT_TEXT, group: "g", content: "ab", font, size, anchor: [40, 40] as Vec2, thread: "filo", borderThread: "filo" }) as unknown as TextSpec;
const docOf = (objects: DesignObject[], th: Partial<Thread>): StitchDocument => ({ ...emptyDoc(), name: "Hotel Miramonti", threads: [{ id: "filo", name: "Rosso", color: "#cc0000", brand: "", code: "", ...th }], objects });
const stitches = (d: StitchDocument) => fullPlan(d).stats.stitches;
const strip = (objs: DesignObject[]) => objs.map(({ nova, ...o }) => { const { sewnFor: _s, ...n } = nova ?? {}; void _s; return (Object.keys(n).length ? { ...o, nova: n } : o) as DesignObject; });

void (async () => {
  const for75 = fontOf("per75", { weight: 75 });
  const forSerafil = fontOf("perserafil", { weight: 75, nova: { yarn: SERAFIL } } as Partial<Thread>);
  const unsaid = fontOf("muto", {});
  const l75 = await layoutLettering(spec("nsd:per75"), for75);
  const lS = await layoutLettering(spec("nsd:perserafil"), forSerafil);
  const l0 = await layoutLettering(spec("nsd:muto"), unsaid);

  // --- m.sewnfor.1 the letters carry their font's thread; a font that does not say it: nothing
  check(l75.length > 0 && l75.every((o) => JSON.stringify(o.nova?.sewnFor) === '{"weight":75}'), `m.sewnfor.1 font for No. 75: every piece ${JSON.stringify(l75[0]?.nova?.sewnFor)}`);
  check(lS.every((o) => o.nova?.sewnFor?.yarn?.id === "serafil-200-2" && o.nova.sewnFor.weight === 75), "m.sewnfor.1 font for Serafil: weight and entry");
  check(l0.every((o) => o.nova?.sewnFor === undefined), "m.sewnfor.1 a font without its thread: no field");

  // --- m.sewnfor.2 the engine: as drawn with the font's thread and heavier ones, denser with Serafil
  const plain = strip(l75);
  const asDrawn = stitches(docOf(plain, { weight: 40 }));
  const n = (th: Partial<Thread>, objs = l75) => stitches(docOf(objs, th));
  check(n({ weight: 75 }) === asDrawn && n({ weight: 60 }) === asDrawn && n({ weight: 40 }) === asDrawn, `m.sewnfor.2 No. 75, 60, 40: the values as drawn (${n({ weight: 75 })}, ${n({ weight: 60 })}, ${n({ weight: 40 })} / ${asDrawn})`);
  // B183: a thread heavier than No. 40 widens as today, with the field or without
  check([30, 12].every((w) => n({ weight: w }) === stitches(docOf(plain, { weight: w })) && n({ weight: w }) < asDrawn), `m.sewnfor.2 No. 30 and No. 12: as today (${n({ weight: 30 })}, ${n({ weight: 12 })} / ${asDrawn})`);
  const withS = n({ weight: 75, nova: { yarn: SERAFIL } } as Partial<Thread>);
  check(withS > asDrawn && withS < asDrawn * 1.12, `m.sewnfor.2 Serafil: denser by 0.5 / 0.467 (${withS} / ${asDrawn})`);
  check(n({ weight: 75, nova: { yarn: SERAFIL } } as Partial<Thread>, lS) === asDrawn, "m.sewnfor.2 a font for Serafil sewn with Serafil: as drawn");
  const before = stitches(docOf(l0, { weight: 75 }));
  check(before === stitches(docOf(plain, { weight: 75 })) && before > asDrawn, `m.sewnfor.2 a font without its thread: as today, No. 75 halves the spacing (${before} / ${stitches(docOf(plain, { weight: 75 }))})`);
  const d75 = docOf(l75, { weight: 75 }), dS = docOf(l75, { weight: 75, nova: { yarn: SERAFIL } } as Partial<Thread>);
  const sp = (l75[0].stitch as { spacing: number }).spacing;
  const at = (d: StitchDocument, o: DesignObject) => sewnSpacing(d, o.id) ?? NaN;
  const denim = { ...d75, fabric: "denim" } as StitchDocument;
  check(Math.abs(at(d75, l75[0]) - sp) < 1e-9 && Math.abs(at(dS, l75[0]) - sp * 0.934) < 1e-9 && Math.abs(at(docOf(l0, { weight: 75 }), l0[0]) - sp * 0.5) < 1e-9, `m.sewnfor.2 the panel's number is the engine's (${at(d75, l75[0])}, ${at(dS, l75[0])} for ${sp})`);
  check(Math.abs(at(denim, l75[0]) - sp * 1.05) < 1e-9, `m.sewnfor.2 the fabric is in it: denim ${at(denim, l75[0])}`);

  // --- m.sewnfor.3 saved and opened again
  const again = readProject("x.nsd", enc.encode(nsdText(d75))).doc;
  check(JSON.stringify(again.objects.map((o) => o.nova?.sewnFor)) === JSON.stringify(l75.map((o) => o.nova?.sewnFor)) && stitches(again) === asDrawn, "m.sewnfor.3 the .nsd keeps it, and sews the same");

  const ajv = new Ajv2020({ strict: false, allErrors: true, logger: false });
  for (const k of ["core", "nsd"]) ajv.addSchema(JSON.parse(readFileSync(path.join(process.cwd(), `../schema/${k}.schema.json`), "utf8")) as object);
  const valid = ajv.getSchema("urn:nsd:schema:nsd")!;
  const dSf = docOf(lS, { weight: 75, nova: { yarn: SERAFIL } } as Partial<Thread>);
  check(valid(JSON.parse(nsdText(d75))) === true && valid(JSON.parse(nsdText(dSf))) === true, `m.sewnfor.3 the file is right by the standard (${ajv.errorsText(valid.errors).slice(0, 200)})`);
  const wrong = JSON.parse(nsdText(d75)) as { objects: { nova: { sewnFor: unknown } }[] };
  wrong.objects[0].nova.sewnFor = { yarn: SERAFIL };
  check(valid(wrong) === false, "m.sewnfor.3 the standard wants the weight");

  // --- m.sewnfor.4 the thread changed after writing: the field stays, the engine divides by the new thread
  const toS = setObjectsChoice(d75, l75.map((o) => o.id), "serafil-200-2");
  check(toS.objects.every((o) => o.nova?.sewnFor?.weight === 75) && stitches(toS) === stitches({ ...toS, objects: toS.objects }) && stitches(toS) > asDrawn, `m.sewnfor.4 to Serafil after: field kept, denser (${stitches(toS)})`);

  // --- m.sewnfor.5 the lettering made bigger: written again from the font
  const big = await layoutLettering(spec("nsd:per75", 20), for75, l75);
  check(big.length > 0 && big.every((o) => o.nova?.sewnFor?.weight === 75), "m.sewnfor.5 bigger: every piece still says No. 75");

  // --- m.sewnfor.6 Ottimizza: the visits keep the field
  const ans = stradaAAnswer(optimizerEngine(), { doc: d75, params: PROGRAM_SEARCH }) as unknown as { doc: StitchDocument };
  check(ans.doc.objects.length > 0 && ans.doc.objects.every((o) => o.nova?.sewnFor?.weight === 75), `m.sewnfor.6 after Ottimizza: ${ans.doc.objects.filter((o) => !o.nova?.sewnFor).length} pieces without it`);

  // --- m.sewnfor.7 (B178.2) dissolved into shapes, then the spacing changed by hand: the field stays, the hand's
  // number is a value like the others (written for No. 75), and the panel says what is sewn
  const loose = d75.objects.map((o) => ({ ...o, text: undefined }));
  const byHand = loose.map((o) => (o.stitch.type === "satin" ? { ...o, stitch: { ...o.stitch, spacing: 0.5 } } : o)) as DesignObject[];
  const dh = docOf(byHand, { weight: 75, nova: { yarn: SERAFIL } } as Partial<Thread>);
  check(loose.every((o) => o.nova?.sewnFor?.weight === 75) && stitches(docOf(loose, { weight: 75 })) === asDrawn, "m.sewnfor.7 dissolved: the field stays, the stitches too");
  const panel = sewnSpacing(dh, byHand[0].id) ?? NaN;
  check(Math.abs(panel - 0.467) < 1e-9 && panel.toFixed(2) === "0.47", `m.sewnfor.7 by hand 0.50 with Serafil: «si cuce a ${panel.toFixed(2)} mm»`);

  done("sewnFor");
})();
