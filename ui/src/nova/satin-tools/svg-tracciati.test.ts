// Import SVG come tracciati senza punto (rev 2342, via del decisore): an SVG that is not already digitized (no
// inkstitch:, no filum:) comes in as tracciati to digitize, {"type":"none"}, with its shape, colour and name, and the
// stitch it would have had kept in nova (the suggested type). Lettering from its texts becomes tracciati too. A fill
// and an outline of one element stay two objects, as today.
//   st.1 which SVG is digitized: Ink/Stitch's and ours keep their stitches;
//   st.2 a real SVG through the engine: fill → tracciato (suggested fill), thin stroke → open tracciato (running),
//        wide stroke → open tracciato (satin, its width); same ids, names, threads, paths;
//   st.3 a fill with an outline: two tracciati, as today;
//   st.4 lettering: tracciati without the text (fill glyphs as they are, a satin glyph as its area);
//   st.5 no minimum jump left: the question at import is not asked;
//   st.6 the hook in lib/actions.ts: after the import steps, before the minimum jump (marked);
//   st.8 decisore, rev 2347: tracciato by tracciato, only one with real Ink/Stitch (or our) parameters on it becomes
//        embroidery; Inkscape's SVG with only the declaration: all tracciati; a mixed file: the others tracciati.
//   st.7 saved and opened again (.nsd): still tracciati, the suggested stitch kept (not in the engine);
//   st.9 TM, rev 2350 (SPEC §4, §6.2, §9): every object has a thread of threads[]; the suggested stitch only under a
//        namespaced key on the object ("app.novastitch.designer.suggested"), nothing in object.nova; the saved .nsd
//        validates against the NSD schema (schema/nsd.schema.json, the same as effepol/nsd-format).

import { check, done } from "../core/testkit";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { importSvg, initSync } from "../../wasm/pkg/filum_wasm";
import type { DesignObject, StitchDocument } from "../../types";
import { minJumpSummary } from "../core/importMinJump";
import { asTracciati, isDigitizedSvg, SUGGESTED, tracciatiOf } from "./svgTracciati";
import Ajv2020 from "ajv/dist/2020";
import { nsdBytes, nsdText } from "../format/serialize";
import { readProject } from "../format/read";

initSync({ module: readFileSync(path.join(process.cwd(), "src", "wasm", "pkg", "filum_wasm_bg.wasm")) });

// st.1
const plain = `<svg xmlns="http://www.w3.org/2000/svg" width="100mm" height="100mm" viewBox="0 0 100 100">
  <rect id="quadro" x="10" y="10" width="30" height="20" fill="#ff0000"/>
  <path id="sottile" d="M 10 60 L 80 60" fill="none" stroke="#0000ff" stroke-width="0.5"/>
  <path id="largo" d="M 10 80 L 80 80" fill="none" stroke="#00aa00" stroke-width="4"/>
  <circle id="tondo" cx="70" cy="25" r="10" fill="#ffcc00" stroke="#000000" stroke-width="0.5"/>
</svg>`;
const declared = plain.replace('<svg xmlns="http://www.w3.org/2000/svg"', '<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkstitch="http://inkstitch.org/namespace"');
const ink = declared.replace('<rect id="quadro"', '<rect inkstitch:fill_method="tatami_fill" id="quadro"');
const ours = plain.replace('<rect id="quadro"', '<rect filum:params="{}" id="quadro"');
check(!isDigitizedSvg(plain) && isDigitizedSvg(ink) && isDigitizedSvg(ours), "st.1 a plain SVG is not digitized; Ink/Stitch's and ours are");
check(!isDigitizedSvg(declared), "st.1 Inkscape with the Ink/Stitch extension, its namespace but no stitches: not digitized (decisore, rev 2344)");

// st.2
const doc = (JSON.parse(importSvg(plain)) as { document: StitchDocument }).document;
const before = doc.objects;
const after = asTracciati(doc).objects;
const by = (id: string) => after.find((o) => o.name === id || o.id === id);
const sugg = (o: DesignObject | undefined) => o?.[SUGGESTED];
check(after.length === before.length && after.every((o) => o.stitch.type === "none"), `st.2 every object a tracciato (${after.map((o) => `${o.name}:${o.stitch.type}`).join(" ")})`);
check(after.every((o, i) => o.id === before[i].id && o.name === before[i].name && o.thread === before[i].thread && JSON.stringify(o.paths) === JSON.stringify(before[i].paths)), "st.2 same ids, names, threads, paths");
check(after.every((o, i) => JSON.stringify(sugg(o)) === JSON.stringify(before[i].stitch)), "st.2 the stitch it would have had kept in nova (suggested)");
const q = by("quadro"), s = by("sottile"), l = by("largo");
check(sugg(q)?.type === "fill" && q!.paths.every((p) => p.closed), `st.2 the rect: a closed tracciato, suggested fill (${sugg(q)?.type})`);
check(sugg(s)?.type === "running" && s!.paths.every((p) => !p.closed), `st.2 the thin stroke: an open tracciato, suggested running (${sugg(s)?.type})`);
check(sugg(l)?.type === "satin" && Math.abs(((sugg(l) as { width?: number }).width ?? 0) - 4) < 0.01, `st.2 the wide stroke: suggested satin 4 mm (${sugg(l)?.type})`);

// st.3
const round = before.filter((o) => o.name.startsWith("tondo"));
check(round.length === 2 && after.filter((o) => o.name.startsWith("tondo")).length === 2, `st.3 the circle's fill and outline: two tracciati (${round.map((o) => o.name).join(", ")})`);

// st.4 lettering (made by hand: a fill glyph and a satin glyph)
const spec = { content: "Ab", group: "txt1" } as unknown as DesignObject["text"];
const glyphFill: DesignObject = { ...before[0], id: "g1", name: "A", text: spec, group: "txt1" };
const glyphSatin: DesignObject = { ...before[0], id: "g2", name: "b", text: spec, group: "txt1", paths: [{ closed: false, nodes: [{ p: [10, 10] }, { p: [10, 30] }] }, { closed: false, nodes: [{ p: [13, 10] }, { p: [13, 30] }] }], stitch: { type: "satin", width: 3 } as unknown as DesignObject["stitch"] };
const lt = asTracciati({ ...doc, objects: [glyphFill, glyphSatin] }).objects;
check(lt.every((o) => o.stitch.type === "none" && !o.text), "st.4 lettering: tracciati without the text");
check(JSON.stringify(lt[0].paths) === JSON.stringify(glyphFill.paths), "st.4 a fill glyph: its outline as it is");
const xs = lt[1].paths.flatMap((p) => p.nodes.map((n) => n.p[0]));
check(lt[1].paths.length === 1 && lt[1].paths[0].closed && Math.min(...xs) <= 10.01 && Math.max(...xs) >= 12.99, `st.4 a satin glyph: its area, closed (${lt[1].paths.length} path, x ${Math.min(...xs)}–${Math.max(...xs)})`);

// st.5
const withJump = asTracciati({ ...doc, objects: before.map((o) => ({ ...o, minJump: 2 })) }).objects;
check(minJumpSummary(withJump) === null, "st.5 no minimum jump left: no question at import");

// st.6
const actions = readFileSync("src/lib/actions.ts", "utf8");
const svgBranch = actions.slice(actions.indexOf('} else if (ext === "svg") {'), actions.indexOf('} else if (ext === "filum"'));
// rev 2357: the SVG is read in readSvgImport (shared with the import command), before the minimum jump's question
const reader = actions.slice(actions.indexOf("export async function readSvgImport("), actions.indexOf("export function mergeImported("));
const iSteps = reader.indexOf("runImportSteps("), iHook = reader.indexOf("tracciatiOf(");
check(svgBranch.indexOf("readSvgImport(") > 0 && svgBranch.indexOf("readSvgImport(") < svgBranch.indexOf("askImportMinJump(") && iSteps > 0 && iHook > iSteps && /NOVAstitch \(module m, rev 2342[,)]/.test(actions), "st.6 the hook: after the import steps, before the minimum jump (marked)");

// st.7
const back = readProject("prova.nsd", nsdBytes({ ...doc, objects: after })).doc.objects;
check(back.length === after.length && back.every((o, i) => o.stitch.type === "none" && JSON.stringify(sugg(o)) === JSON.stringify(sugg(after[i]))), `st.7 saved and opened again: tracciati, suggested kept (${back.map((o) => sugg(o)?.type ?? "∅").join(" ")})`);

// st.8
const types = (svg: string) => tracciatiOf((JSON.parse(importSvg(svg)) as { document: StitchDocument }).document, svg).objects.map((o) => `${o.name}:${o.stitch.type}`).join(" ");
const onlyDeclared = types(declared);
check(!/:(fill|running|satin)/.test(onlyDeclared), `st.8 Inkscape with only the declaration: all tracciati (${onlyDeclared})`);
const mixed = types(ink);
check(/quadro:fill/.test(mixed) && /sottile:none/.test(mixed) && /largo:none/.test(mixed) && /tondo[^ ]*:none/.test(mixed) && !/tondo[^ ]*:(fill|running)/.test(mixed), `st.8 mixed: the rect with parameters embroidery, the others tracciati (${mixed})`);
const labelled = ink.replace('<path id="sottile"', '<path id="p1" inkscape:label="sottile" embroider_running_stitch_length_mm="2"').replace('<svg xmlns=', '<svg xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" xmlns=');
const byLabel = types(labelled);
check(/sottile:running/.test(byLabel) && /largo:none/.test(byLabel), `st.8 by Inkscape's label too, and the old embroider_ parameters (${byLabel})`);
const oursAll = types(ours.replace("<svg xmlns=", '<svg xmlns:filum="https://github.com/benkl/filum#namespace" xmlns='));
check(/quadro:fill/.test(oursAll) && /largo:none/.test(oursAll), `st.8 ours: the same rule (${oursAll})`);
const both = types(declared.replace('<circle id="tondo"', '<circle inkstitch:fill_method="tatami_fill" id="tondo"'));
check(/tondo:fill/.test(both) && /tondo outline:(running|satin)/.test(both) && /quadro:none/.test(both), `st.8 a filled element with parameters: its outline (the engine's «… outline») stays embroidery too (${both})`);
const plainAll = types(plain);
check(!/:(fill|running|satin)/.test(plainAll), `st.8 a plain SVG: all tracciati (${plainAll})`);

// st.9
const mixedDoc = tracciatiOf((JSON.parse(importSvg(ink)) as { document: StitchDocument }).document, ink);
const threadIds = new Set(mixedDoc.threads.map((th) => th.id));
check(mixedDoc.threads.length > 0 && mixedDoc.objects.every((o) => threadIds.has(o.thread)), `st.9 every object, tracciati too, has a thread of threads[] (${mixedDoc.objects.map((o) => `${o.name}:${o.thread}`).join(" ")})`);
check(mixedDoc.objects.every((o) => o.nova === undefined || !("suggested" in o.nova)) && mixedDoc.objects.some((o) => SUGGESTED in o) && SUGGESTED === "app.novastitch.designer.suggested", "st.9 the suggested stitch under the namespaced key only, nothing new in object.nova");
const schemaDir = "../schema";
const ajv = new Ajv2020({ allErrors: true, strict: false });
for (const f of ["uint", "uint8", "uint16", "uint32", "uint64", "int32", "int64", "int", "double", "float"]) ajv.addFormat(f, { type: "number", validate: (n: number) => Number.isFinite(n) });
ajv.addSchema(JSON.parse(readFileSync(`${schemaDir}/core.schema.json`, "utf8")));
const validate = ajv.compile(JSON.parse(readFileSync(`${schemaDir}/nsd.schema.json`, "utf8")));
const saved = JSON.parse(new TextDecoder().decode(nsdBytes(mixedDoc)));
// NSD_OUT=<file>: the same .nsd written out, for effepol/nsd-format's tools/validate.py (the PR's proof)
const nsdOut = (process as unknown as { env: Record<string, string | undefined> }).env.NSD_OUT;
if (nsdOut) writeFileSync(nsdOut, nsdText(mixedDoc));
check(!!validate(saved), `st.9 the saved .nsd validates against the NSD schema${validate.errors ? `: ${ajv.errorsText(validate.errors).slice(0, 300)}` : ""}`);

done("import SVG come tracciati");
