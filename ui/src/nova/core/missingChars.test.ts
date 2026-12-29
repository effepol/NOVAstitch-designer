// Module w (B69, human decision-maker): the notice for the characters a font has no letter for.
//   w.1 the characters it has no letter for, each once, in the order written: «M.R.» in a font without «.» says «.»;
//   w.2 space and new line do not count;
//   w.3 a character the font writes with another it has (a font of capitals and «mr») is not missing;
//   w.4 the text of the notice, in Italian and in English, with the characters after it;
//   w.5 a new lettering with a missing character: one notice; with nothing missing: none;
//   w.6 written a key at a time («M», «M.», «M.R», «M.R.»): one notice, not one a key; a character taken away and written again
//       is not said again; a new one is, with all those missing;
//   w.7 another font for a lettering already written: the notice again, for what that font lacks; none where it lacks nothing;
//   w.8 the notice stops nothing and changes no stitch: the lettering is the same as laid out without it;
//   w.9 the picture in the font window writes what the font says («mr»), when it has those letters; else as before.

import { check, done } from "./testkit";
import { DEFAULT_TEXT, generateText, type TextSpec } from "../../lib/text";
import { createTextAt, finishWriting, textSpec, updateText } from "../../lib/textOps";
import { missingChars } from "../../lib/textLayout";
import { sampleOfFont, type EmbroideryFont, type EmbroideryGlyph } from "../../lib/fonts";
import { emptyDoc, useStore } from "../../store";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { registerFontSource } from "./fontSources";
import { setLanguage, t } from "./i18n";
import { forgetMissing, missingNotice } from "./missingChars";
import { sampleText } from "../font-creator/fontPictures";
import { wireAppEngine } from "../font-creator/fontkit";

/** A font of these letters, each a 4 mm box. */
function fakeFont(key: string, letters: string, more: Partial<EmbroideryFont> = {}): EmbroideryFont {
  const names = new Set([...letters]);
  return {
    kind: "embroidery", key, name: key, size: 10, minScale: 1, maxScale: 1, leading: 15, space: 3, advDefault: null, adv: {}, kerning: {},
    letterCase: "", defaultGlyph: "", direction: "ltr", colors: ["#000000"], names, variant: "ltr", variants: ["ltr"], reversible: true,
    namesOf: () => names,
    glyph: async (name: string): Promise<EmbroideryGlyph> => ({
      name,
      objects: [{
        id: name, name, thread: "t", visible: true, locked: false,
        paths: [{ closed: true, nodes: [{ p: [0, -10] }, { p: [4, -10] }, { p: [4, 0] }, { p: [0, 0] }] }],
        stitch: { type: "running", length: 2.5, tolerance: 0.2, repeats: 0, beanRepeats: 0, method: "running" } as unknown as DesignObject["stitch"],
        trimAfter: false, stopAfter: false,
      }],
      colors: [0], width: 4, minX: 0,
    }),
    ...more,
  } as EmbroideryFont;
}
const fonts = new Map([
  ["nodot", fakeFont("w:nodot", "MRAB")],
  ["dot", fakeFont("w:dot", "MRAB.")],
  ["nor", fakeFont("w:nor", "MAB")],
  ["caps", fakeFont("w:caps", "MRAB", { letterCase: "upper" })],
]);
registerFontSource({ id: "w", module: "w", list: () => [], load: () => Promise.reject(new Error("asked")), open: async (k) => fonts.get(k)! });

const spec = (content: string, font = "nodot"): TextSpec => ({ ...DEFAULT_TEXT, group: "g", content, font: `w:${font}`, size: 10, anchor: [0, 0] as Vec2, thread: "t", borderThread: "t" }) as TextSpec;
const toasts: string[] = [];
useStore.setState({ toast: (x: string) => void toasts.push(x) } as never);
const settle = async () => {
  await finishWriting();
  // the notice comes after the font is opened
  for (let i = 0; i < 5; i++) await new Promise((ok) => setTimeout(ok, 0));
};
const json = (o: unknown) => JSON.stringify(o, (k, v) => (k === "id" ? undefined : v));

void (async () => {
  await wireAppEngine();
  setLanguage("it");
  const f = fonts.get("nodot")!;
  // w.1
  check(missingChars(spec("M.R."), f).join("") === ".", `w.1 «M.R.»: ${missingChars(spec("M.R."), f)}`);
  check(missingChars(spec("AxB.x;"), f).join("") === "x.;", `w.1 each once, as written: ${missingChars(spec("AxB.x;"), f)}`);
  // w.2
  check(missingChars(spec("MR AB\nBA  RM"), f).length === 0, "w.2 space and new line are not missing");
  // w.3
  const caps = fonts.get("caps")!;
  check(missingChars(spec("mr ab", "caps"), caps).length === 0, `w.3 a font of capitals writes «mr»: ${missingChars(spec("mr ab", "caps"), caps)}`);
  check(missingChars(spec("mr.", "caps"), caps).join("") === ".", "w.3 … and still lacks «.»");
  // w.4
  check(t("core.text.missing_chars", { chars: "." }) === "Attenzione: carattere non presente in questo font: .", `w.4 it: ${t("core.text.missing_chars", { chars: "." })}`);
  setLanguage("en");
  check(t("core.text.missing_chars", { chars: ". ;" }) === "Warning: character not in this font: . ;", `w.4 en: ${t("core.text.missing_chars", { chars: ". ;" })}`);
  setLanguage("it");
  check(missingNotice("x", "w:nodot", []) === null, "w.4 nothing missing: no notice");
  forgetMissing();

  // w.5
  useStore.setState({ doc: { ...emptyDoc(), threads: [{ id: "t", name: "", color: "#000000" }], objects: [] } as unknown as StitchDocument });
  toasts.length = 0;
  const g = await createTextAt([0, 0], "M.", { font: "w:nodot" });
  await settle();
  check(toasts.length === 1 && toasts[0] === "Attenzione: carattere non presente in questo font: .", `w.5 a new lettering: ${JSON.stringify(toasts)}`);
  toasts.length = 0;
  await createTextAt([0, 30], "MR", { font: "w:nodot" });
  await settle();
  check(toasts.length === 0, `w.5 nothing missing: ${JSON.stringify(toasts)}`);

  // w.6
  toasts.length = 0;
  for (const c of ["M", "M.", "M.R", "M.R."]) {
    void updateText(g, { content: c });
    await settle();
  }
  check(textSpec(g)?.content === "M.R." && toasts.length === 0, `w.6 «.» taken away and written again: ${JSON.stringify(toasts)}`);
  const g2 = await createTextAt([0, 60], "M", { font: "w:nodot" });
  await settle();
  toasts.length = 0;
  for (const c of ["M.", "M.R", "M.R."]) {
    void updateText(g2, { content: c });
    await settle();
  }
  check(toasts.length === 1 && toasts[0].endsWith(": ."), `w.6 a key at a time: one notice (${JSON.stringify(toasts)})`);
  toasts.length = 0;
  void updateText(g2, { content: "M.R.;" });
  await settle();
  check(toasts.length === 1 && toasts[0].endsWith(": . ;"), `w.6 a character not said yet: the notice with all (${JSON.stringify(toasts)})`);

  // w.7
  toasts.length = 0;
  void updateText(g2, { font: "w:dot" });
  await settle();
  check(textSpec(g2)?.font === "w:dot" && toasts.length === 1 && toasts[0].endsWith(": ;"), `w.7 a font with «.»: ${JSON.stringify(toasts)}`);
  toasts.length = 0;
  void updateText(g2, { content: "M.R." });
  await settle();
  void updateText(g2, { font: "w:nor" });
  await settle();
  check(toasts.length === 1 && toasts[0].endsWith(": . R"), `w.7 a font without «R» nor «.»: ${JSON.stringify(toasts)}`);
  toasts.length = 0;
  void updateText(g2, { font: "w:dot" });
  await settle();
  check(toasts.length === 0, `w.7 a font that lacks nothing: no notice (${JSON.stringify(toasts)})`);

  // w.8
  const mine = useStore.getState().doc.objects.filter((o) => o.text?.group === g);
  const plain = await generateText({ ...textSpec(g)! });
  check(mine.length > 0 && json(mine.map((o) => [o.paths, o.stitch])) === json(plain.map((o) => [o.paths, o.stitch])), "w.8 the lettering is the one laid out without the notice");

  // w.9
  const polsino = { names: new Set([..."ABMRmr"]), colors: ["#000000"], sample: "mr" };
  check(sampleText(polsino) === "mr", `w.9 the font says «mr»: ${sampleText(polsino)}`);
  check(sampleText({ ...polsino, sample: "zz" }) === "A", `w.9 letters it lacks: as before (${sampleText({ ...polsino, sample: "zz" })})`);
  check(sampleText({ names: new Set([..."Ana"]), colors: ["#000000"] }) === "Anna", "w.9 a font that says nothing: «Anna»");
  check(sampleOfFont({ sample: " mr " }) === "mr" && sampleOfFont({ groups: ["initials"] }) === undefined && sampleOfFont(undefined) === undefined, "w.9 read from the font's extension");
  done("missingChars");
})();
