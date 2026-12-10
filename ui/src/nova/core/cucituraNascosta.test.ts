// Module 0, contract rev 2050 (Signor Poletti): «Remove hidden stitching» (removeOverlaps), taken from Filum, is gone.
// NOVAstitch sews everything. A file with the option on opens with no warning and sews whole; the option is not
// written again; nothing in the menus, the Design and Selection panels or the density panel turns it on.

import { check, done } from "./testkit";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { initSync, StitchEngine } from "../../wasm/pkg/filum_wasm";
import { readProject } from "../format/read";
import { nsdText } from "../format/serialize";
import { defaultDesignOptions } from "../../lib/geometry";
import type { StitchDocument } from "../../types";

const ui = process.cwd();
const src = (...p: string[]) => readFileSync(path.join(ui, "src", ...p), "utf8");
const filum = readFileSync(path.resolve(ui, "..", "schema", "examples", "Stemma.filum"), "utf8");
check(/"removeOverlaps": true/.test(filum), "(the test file has «Remove hidden stitching» on)");

// ---- 2: opened with no warning, sewn whole, not written again
const read = readProject("Stemma.filum", new TextEncoder().encode(filum));
check(read.warnings.length === 0, "2 a file with the option on opens with no warning");
const text = nsdText(read.doc);
check(!text.includes("removeOverlaps"), "2 the option is not written in the .nsd");
check(nsdText(readProject("Stemma.nsd", new TextEncoder().encode(text)).doc) === text, "2 opened and saved again: the same bytes");
check(!("removeOverlaps" in defaultDesignOptions()), "2 a new design has no removeOverlaps");

initSync({ module: readFileSync(path.join(ui, "src", "wasm", "pkg", "filum_wasm_bg.wasm")) });
type Plan = { coords: Float32Array; flags: Uint8Array; objects: Uint32Array };
const plan = (d: StitchDocument) => new StitchEngine().plan(JSON.stringify(d)) as Plan;
const on = plan({ ...read.doc, options: { ...read.doc.options!, removeOverlaps: true } });
const off = plan({ ...read.doc, options: { ...read.doc.options!, removeOverlaps: false } });
const same = on.coords.length === off.coords.length && on.coords.every((x, i) => x === off.coords[i]) && on.flags.every((f, i) => f === off.flags[i]) && on.objects.every((o, i) => o === off.objects[i]);
check(same && on.coords.length > 0, `2 the option on sews exactly as off: everything (${on.coords.length / 2} stitches)`);
// the objects under others are sewn: every visible object has stitches
const sewn = new Set(on.objects);
const visible = read.doc.objects.map((o, i) => (o.visible ? i : -1)).filter((i) => i >= 0);
check(visible.every((i) => sewn.has(i)), "2 every visible object has its stitches (none left out under another)");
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
done("module 0, «Remove hidden stitching» gone (rev 2050)");
