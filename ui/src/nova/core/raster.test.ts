// NOVAstitch (module 0, contract rev 2153/2208): the auto-digitizer is out of the program;
// every way in that imported a raster picture adds it as a reference picture, as «Add reference picture…».
// «Import artwork or embroidery» stays as it is for the other files.

import { check, done } from "./testkit";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const src = (...p: string[]) => readFileSync(path.join(process.cwd(), "src", ...p), "utf8");
const menu = src("components", "menuModel.ts");
const bars = src("components", "Bars.tsx");
const app = src("App.tsx");
const refBar = src("components", "ReferenceBar.tsx");
const canvas = src("canvas", "Canvas.tsx");
const cross = src("components", "CrossStitchAssistant.tsx");
const actions = src("lib", "actions.ts");

// nothing opens the auto-digitizer any more
const opens = /setDialog\("digitize"\)|openDigitizer\(/;
for (const [name, text] of [["menu", menu], ["bar", bars], ["welcome page", app], ["reference bar", refBar], ["canvas", canvas], ["cross stitch assistant", cross], ["import", actions]] as const) {
  check(!opens.test(text), `${name}: the auto-digitizer is not opened`);
}
check(!/filum\.menu\.digitize_a_picture|filum\.menu\.cross_stitch_from_a_picture/.test(menu), "menu: no «Digitize a picture», no «Cross stitch from a picture»");
check(/filum\.menu\.add_reference_picture"\), icon: ImagePlus, run: \(\) => void addReferencePicture\(\)/.test(menu), "menu: «Add reference picture…» stays");
check(/filum\.menu\.import_artwork_or_embroidery"\), icon: Import, kbd: `\$\{mod\}I`, run: importFile/.test(menu), "menu: «Import artwork or embroidery…» as it is");
check(/data-nova="core" title=\{coreT\("core\.raster\.add"\)\} onClick=\{\(\) => void addReferencePicture\(\)\}/.test(bars), "bar: the picture button adds a reference picture (module 0's, its own words)");
check(/onClick=\{importFile\}/.test(bars), "bar: «Import artwork or embroidery file» as it is");
check(/data-nova="core" onClick=\{\(\) => void addReferencePicture\(\)\}[\s\S]{0,120}core\.raster\.card/.test(app), "welcome page: «Trace an image» instead of «Auto-digitize»");
check(!/filum\.barre\.auto_digitize_this_picture/.test(refBar), "reference bar: no «Auto-digitize this picture»");
check(!/\["digitize", </.test(canvas) && /\["reference", </.test(canvas), "a picture dragged onto the canvas: only «Reference picture»");
// a picture opened, imported or dropped on the window: a reference picture
check(/if \(IMAGE_EXT\.includes\(ext\)\) \{\n\s*await addReference\(name, bytes\);\n\s*return;/.test(actions), "a picture opened or imported: a reference picture");
check(/extensions: \["png", "jpg", "jpeg", "webp", "bmp", "gif"\]/.test(menu) && /const IMAGE_EXT = \["png", "jpg", "jpeg", "webp", "bmp", "gif"\]/.test(actions), "the same raster pictures as Filum's import");
// rev B202–B205: its window, its models and the cross stitch from a picture are deleted, not only unreachable
const exists = (...p: string[]) => existsSync(path.join(process.cwd(), ...p));
check(!["src/components/DigitizeDialog.tsx", "src/components/RegionEditor.tsx", "src/lib/ml.ts", "src/lib/digitizePresets.ts", "scripts/bundle-models.mjs"].some((f) => exists(f)), "the auto-digitizer's window and models are gone");
const pkg = readFileSync(path.join(process.cwd(), "package.json"), "utf8");
check(!/onnx|tesseract|bundle-models/.test(pkg), "nothing of the models in the package");
// rev 2208 (17/12, w's report): Preferences have no «Digitizer» tab any more
const settings = src("components", "SettingsDialog.tsx");
check(!/id: "digitizer"/.test(settings) && /TABS\.map\(/.test(settings), "Preferences: no «Digitizer» tab");
check(/TABS\.some\(\(t\) => t\.id === stored\) \? stored : "appearance"/.test(settings), "Preferences: a «Digitizer» tab remembered from before opens «Appearance»");
done("autodigitalizzatore tolto, immagini come riferimento");
