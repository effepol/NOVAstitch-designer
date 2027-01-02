// Module w (B48, B49, human decision-maker): the Ink/Stitch fonts no longer come with the program.
//   fm.1 a font that is no longer there: «Il font {font} non è installato», by its name, not the address of a missing file
//   fm.2 a new lettering starts in Base; with a remembered font that is no longer there, in Base too; with one there, in it
//   fm.3 a lettering of a design in a font that is no longer there stays as it was (its letters are in the design)
// Uso: npm run test:match -- core/fontMissing

import { check, done } from "./testkit";
import { DEFAULT_FONT, loadFont } from "../../lib/fonts";
import { createTextAt, textSpec, updateText } from "../../lib/textOps";
import { useStore } from "../../store";
import { wireAppEngine } from "../font-creator/fontkit";
import { OUR, serveOurFonts } from "../font-creator/ourFonts";

serveOurFonts();
const S = () => useStore.getState();

void (async () => {
  await wireAppEngine();

  // --- fm.1
  const why = await loadFont("emb:amitaclo").then(() => "", (e: Error) => e.message);
  check(/^(Il font Amitaclo non è installato|Font Amitaclo is not installed)$/.test(why), `fm.1 a font that is gone: by its name (${why})`);

  // --- fm.2
  check(DEFAULT_FONT === OUR.base, "fm.2 the font a lettering starts with: Base");
  localStorage.removeItem("filum.textDefaults");
  const a = await createTextAt([0, 0], "Anna");
  check(textSpec(a)?.font === OUR.base && S().doc.objects.some((o) => o.text?.group === a), `fm.2 nothing remembered: Base (${textSpec(a)?.font})`);
  localStorage.setItem("filum.textDefaults", JSON.stringify({ font: "emb:amitaclo", size: 12 }));
  const b = await createTextAt([0, 40], "Anna");
  check(textSpec(b)?.font === OUR.base && textSpec(b)?.size === 12 && S().doc.objects.some((o) => o.text?.group === b), `fm.2 a remembered font that is gone: Base, the rest as remembered (${textSpec(b)?.font})`);
  localStorage.setItem("filum.textDefaults", JSON.stringify({ font: OUR.lastra }));
  const c = await createTextAt([0, 80], "Anna");
  check(textSpec(c)?.font === OUR.lastra, `fm.2 a remembered font that is there: that one (${textSpec(c)?.font})`);

  // --- fm.3
  const mine = S().doc.objects.filter((o) => o.text?.group === a).map((o) => ({ ...o, text: { ...o.text!, font: "emb:amitaclo" } }));
  useStore.setState({ doc: { ...S().doc, objects: mine } });
  const before = S().doc;
  check(!(await updateText(a, { content: "Giulia" })) && S().doc === before, "fm.3 its text changed: the lettering stays as it was");
  done("the fonts that are no longer there (module w)");
})();
