// Module 0, contract rev 2050–2051 (the human decision-maker): «Remove hidden stitching» (removeOverlaps), taken from Filum,
// is gone, from the program and from the standard (nsd-format ec6d4b3). NOVAstitch sews everything. A file with
// the old settings opens with no warning and sews whole; saved again it keeps them intact (SPEC §9, unknown
// fields); a new design never has them; nothing in the menus, the Design and Selection panels or the density
// panel turns it on.

import { check, done } from "./testkit";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { initSync, StitchEngine } from "../../wasm/pkg/filum_wasm";
import { readProject } from "../format/read";
import { nsdText } from "../format/serialize";
import { defaultDesignOptions, defaultFill, defaultRunning } from "../../lib/geometry";
import { emptyDoc } from "../../store";
import type { DesignObject, StitchDocument, SubPath } from "../../types";

const ui = process.cwd();
const src = (...p: string[]) => readFileSync(path.join(ui, "src", ...p), "utf8");

// ---- a design with a fill under another and a line under both
const square = (x: number, y: number, s: number): SubPath[] => [{ closed: true, nodes: [[x, y], [x + s, y], [x + s, y + s], [x, y + s]].map((p) => ({ p: p as [number, number] })) }];
const obj = (id: string, paths: SubPath[], stitch: DesignObject["stitch"]): DesignObject =>
  ({ id, name: id, thread: "T1", visible: true, locked: false, paths, stitch, trimAfter: false, stopAfter: false });
const base: StitchDocument = {
  ...emptyDoc(),
  options: defaultDesignOptions(),
  threads: [{ id: "T1", name: "Rosso", color: "#cc0000", brand: "", code: "" }],
  objects: [
    obj("a", square(0, 0, 30), { type: "fill", ...defaultFill() }),
    obj("l", [{ closed: false, nodes: [{ p: [2, 15] }, { p: [28, 15] }] }], { type: "running", ...defaultRunning() }),
    obj("b", square(5, 5, 20), { type: "fill", ...defaultFill() }),
  ],
};
const OLD = { removeOverlaps: true, overlapMargin: 0, coverMinWidth: 1.5, coverMaxSpacing: 1, texturedCovers: true, appliqueCovers: true, minFragment: 2, keepUnderlay: true, trimRunning: true };
const RULE = { covers: "never", keep: true };

// ---- 2 (SPEC §9): a file of others with the old settings
const ours = nsdText(base);
const json = JSON.parse(ours) as { options: Record<string, unknown>; objects: Record<string, unknown>[] };
Object.assign(json.options, OLD);
json.objects[0].hidden = RULE;
const theirs = JSON.stringify(json, null, 2);
const read = readProject("altri.nsd", new TextEncoder().encode(theirs));
check(read.warnings.length === 0 && !read.readOnly, "2 a file with the old settings opens with no warning");
const again = nsdText(read.doc);
const saved = JSON.parse(again) as typeof json;
check(Object.entries(OLD).every(([k, v]) => saved.options[k] === v), "2 saved again, the old settings of the file are kept intact (SPEC §9)");
check(JSON.stringify(saved.objects[0].hidden) === JSON.stringify(RULE), "2 saved again, an object's old hidden rule is kept intact");
check(nsdText(readProject("altri.nsd", new TextEncoder().encode(again)).doc) === again, "2 opened and saved again: the same bytes");
// a new design never has them
const fresh = JSON.parse(ours) as typeof json;
check(Object.keys(OLD).every((k) => !(k in fresh.options) && !(k in defaultDesignOptions())), "2 a new design has none of the old settings");
check(fresh.objects.every((o) => !("hidden" in o)), "2 a new design's objects have no hidden rule");

initSync({ module: readFileSync(path.join(ui, "src", "wasm", "pkg", "filum_wasm_bg.wasm")) });
type Plan = { coords: Float32Array; flags: Uint8Array; objects: Uint32Array };
const plan = (d: StitchDocument) => new StitchEngine().plan(JSON.stringify(d)) as Plan;
const on = plan(read.doc);
const off = plan(base);
const same = on.coords.length === off.coords.length && on.coords.every((x, i) => x === off.coords[i]) && on.flags.every((f, i) => f === off.flags[i]) && on.objects.every((o, i) => o === off.objects[i]);
check(same && on.coords.length > 0, `2 the old settings sew exactly as without them: everything (${on.coords.length / 2} stitches)`);
// the objects under others are sewn: every visible object has stitches
const sewn = new Set(on.objects);
check(read.doc.objects.every((_, i) => sewn.has(i)), "2 every object has its stitches (none left out under another)");
check(!("stitchedShapes" in StitchEngine.prototype), "1 the engine has no stitched shapes any more");

// ---- 1: nothing turns it on, nothing shows it
const menu = src("components", "menuModel.ts");
check(!/remove_hidden_stitching|show_hidden_stitching|removeOverlaps|showHidden/.test(menu), "1 no «Remove hidden stitching» or «Show hidden stitching» in the menus");
check(!existsSync(path.join(ui, "src", "components", "HiddenStitching.tsx")) && !existsSync(path.join(ui, "src", "lib", "hiddenStitching.ts")), "1 the Design ▸ / Selection ▸ Hidden stitching sections are gone");
check(!/HiddenStitching/.test(src("components", "Dock.tsx")), "1 the Dock shows no hidden-stitching section");
check(!/removeOverlaps|remove_hidden/.test(src("components", "DensityPanel.tsx")), "1 the density panel has no «Remove hidden» button");
check(!/showHidden|hiddenShapes/.test(src("store.ts") + src("canvas", "Canvas.tsx") + src("canvas", "render.ts")), "1 no «hidden stitching» view on the canvas");
check(!/^\.hs-/m.test(src("styles.css")), "1 no hidden-stitching styles");
const it = JSON.parse(src("nova", "i18n", "filum", "it.json")) as Record<string, string>;
check(!Object.keys(it).some((k) => /hidden_stitching|remove_hidden|\.hs_/.test(k)), "1 no hidden-stitching texts in the catalogue");
done("module 0, «Remove hidden stitching» gone (rev 2050–2051)");
