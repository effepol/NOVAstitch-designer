// Module k (Font Creator), part k-9: the font in the real Lettering, the steps.
// k.7  font saved with A and B: read back by the program (the lettering's own
//      loading, through module 0's font source), «AB» has as many stitches as in the Font Creator
// k.13 «digitalizza la A»: done when the A has an object, its start and its end (k-10: the
//      steps of the panel tick «Imposta» and «Controlla e salva» from the font)
// k.25 saved: FONT/<name> with font.json, ltr.svg, preview.png, LICENSE; the font in the Lettering with no restart

import { check, done } from "../core/testkit";
import { setLanguage } from "../core/i18n";
import { importedFonts, loadFont, type EmbroideryFont } from "../../lib/fonts";
import { layoutText } from "../../lib/textLayout";
import type { TextSpec } from "../../lib/text";
import { onFontListChange } from "../core/fontSources";
import type { DesignObject } from "../../types";
import { memStore, planOf, satin, wireAppEngine } from "./fontkit";
import { emptyGlyph, newFont, type FontProject } from "./model";
import { designOf, setText } from "./glyphs";
import { install } from "./install";
import { saveCurrent, session, setFontStore, startFont, changeFont } from "./session";
import { glyphDigitized, tappeDone } from "./steps";
import { userFontKey } from "./source";

const glyph = (f: FontProject, ch: string, objects: DesignObject[]): FontProject => ({ ...f, glyphs: { ...f.glyphs, [ch]: { ...emptyGlyph(), status: "done", objects } } });
const spec = (content: string, font: string, size: number): TextSpec => ({ group: "g", content, font, size, letterSpacing: 0, lineSpacing: 1, align: "left", arc: 0, rotation: 0, anchor: [0, 0], style: "fill", borderWidth: 1, fillAngle: 45, thread: "k1", borderThread: "k1" });

(async () => {
  setLanguage("it");
  await wireAppEngine();
  const store = memStore();
  setFontStore(() => store);
  const off = install();

  // --- k.13
  let f = newFont();
  f.info = { ...f.info, name: "Lettering Uno", font_license: "SIL Open Font License v1.1" };
  const A = [satin("l", 0.6, 0, 5.6, -15, 2.4), satin("r", 5.6, -15, 10.6, 0, 1.2), satin("b", 3.2, -5, 8, -5, 1)];
  f = glyph(f, "A", A);
  check(tappeDone(f, false).setup && !glyphDigitized(f, "A"), "k.13 «digitalizza la A»: objects but no start and end yet → not done (and «Imposta» is)");
  f = glyph(f, "A", [{ ...A[0], start: [0.6, 0] }, A[1], { ...A[2], end: [8, -5] }]);
  check(glyphDigitized(f, "A"), "k.13 …with an object, its start and its end → done");
  check(!tappeDone(f, false).letters && !tappeDone(f, false).save, "the next steps wait");
  f = glyph(f, "B", [satin("s", 1.1, 0, 1.1, -15, 2.2), satin("t", 1.1, -15, 8, -11, 1.4), satin("m", 8, -11, 1.1, -7.5, 1.4), satin("d", 1.1, -7.5, 8.5, -3, 1.4), satin("e", 8.5, -3, 1.1, 0, 1.4)]);

  // --- k.25: saved from the panel's session; the lettering hears of it
  let heard = 0;
  const offHeard = onFontListChange(() => heard++);
  startFont(f);
  await saveCurrent();
  const dir = "FONT/Lettering Uno";
  const names = [...store.files.keys()].filter((p) => p.startsWith(dir + "/")).map((p) => p.slice(dir.length + 1)).sort();
  check(session().dir === dir && names.join() === "LICENSE,font-work.nsd,font.json,ltr.svg,preview.png", `k.25 FONT/<name> with font.json, ltr.svg, preview.png, LICENSE (${names})`);
  check(heard >= 1, "k.25 the lettering's font window is told the list changed");
  check(/Lettering/.test(session().message?.text ?? ""), `the user is told the font is in the Lettering (${session().message?.text})`);
  check(tappeDone(session().font, true).save, "the last step: saved");
  const listed = (await importedFonts()).find((x) => x.key === userFontKey("Lettering Uno"));
  check(!!listed && listed.name === "Lettering Uno" && listed.kind === "embroidery", "k.25 the font is in the Lettering's list, with no restart");

  // --- k.7 in the real Lettering
  const font = (await loadFont(userFontKey("Lettering Uno"))) as EmbroideryFont;
  check(font.kind === "embroidery" && font.size === 15, `the lettering loads it (${font.kind}, ${font.size} mm)`);
  const lettered = await layoutText(spec("AB", font.key, font.size), font);
  const inLettering = planOf(designOf(f, lettered)).stats.stitches;
  const inCreator = planOf(designOf(f, setText(f, "AB"))).stats.stitches;
  check(inCreator > 100 && inLettering === inCreator, `k.7 «AB» in the real Lettering: as many stitches as in the Font Creator (${inLettering} / ${inCreator})`);

  // saved again: the next lettering uses the new version
  changeFont((x) => glyph(x, "B", [...x.glyphs.B.objects, satin("x", 4, -14, 4, -1, 1.2)]));
  await saveCurrent();
  const font2 = (await loadFont(userFontKey("Lettering Uno"))) as EmbroideryFont;
  const again = planOf(designOf(f, await layoutText(spec("AB", font2.key, font2.size), font2))).stats.stitches;
  check(again > inLettering, `saved again: the lettering uses the new version (${inLettering} → ${again})`);

  offHeard();
  off();
  done("lettering (k-9)");
})();
