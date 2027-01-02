// B18 points 4 and 6 (decision rev 2397, B19: files of modules d and k, made by m).
//   co.1 the manual stitch check (nova/needle-path/manual.ts, module d) leaves out hidden objects, as every other check:
//        a hidden object is not sewn and not exported (the engine skips it); a visible one is still checked;
//   co.2 Font Creator (nova/font-creator/folder.ts, module k): with «I am not the author» on, saving needs the original
//        font's name (the field marked required), with a message in Italian and in English; with the name, or without
//        «not the author», it saves as before;
//   co.3 marked.

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { emptyDoc } from "../../store";
import { setLanguage } from "../core/i18n";
import { manualIssues } from "../needle-path/manual";
import { saveProblem } from "../font-creator/folder";
import { newFont } from "../font-creator/model";
import type { DesignObject } from "../../types";

setLanguage("it");
const src = (f: string) => readFileSync(path.join(process.cwd(), "src", f), "utf8");

// ---- co.1
const long = (id: string, visible: boolean) =>
  ({ id, name: id, thread: "t1", paths: [{ closed: false, nodes: [{ p: [0, 0] }, { p: [20, 0] }] }], stitch: { type: "manual" }, visible, locked: false }) as unknown as DesignObject;
const doc = { ...emptyDoc(), objects: [long("shown", true), long("hidden", false)] };
const issues = manualIssues(doc);
check(issues.some((i) => i.objId === "shown"), "co.1 a visible manual object with a 20 mm stitch is checked");
check(!issues.some((i) => i.objId === "hidden"), `co.1 a hidden one is left out (${issues.map((i) => i.objId).join(", ")})`);

// ---- co.2
const font = newFont();
font.info = { ...font.info, name: "Prova", font_license: "SIL Open Font License v1.1" };
check(saveProblem(font) === null, "co.2 the author's own font, without an original: it saves");
const copy = { ...font, notAuthor: true, info: { ...font.info, original_font: " " } };
const it = saveProblem(copy);
setLanguage("en");
const en = saveProblem(copy);
setLanguage("it");
check(!!it && !!en && it !== en, `co.2 «not the author» without the original font's name: not saved, a message in both languages (${it})`);
check(saveProblem({ ...copy, info: { ...copy.info, original_font: "Roboto" } }) === null, "co.2 with the original font's name: it saves");

// ---- co.3
check(/NOVAstitch \(module m, B18\)/.test(src("nova/needle-path/manual.ts")), "co.3 manual.ts (module d) is marked");
check(/NOVAstitch \(module m, B18\)/.test(src("nova/font-creator/folder.ts")), "co.3 folder.ts (module k) is marked");
done("controlli");
