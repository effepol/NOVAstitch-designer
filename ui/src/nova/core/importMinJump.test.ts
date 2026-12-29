// NOVAstitch (module 0, the human decision-maker rev 1988 point 7, texts rev 1993): opening or importing an
// Ink/Stitch file whose objects carry a minimum jump asks «Align with the design's values?». «Align»
// drops the minimum jump before the design gets the objects (so it is one step with the import);
// «Keep the file's», Esc and × change nothing.

import { check, done } from "./testkit";
import type { DesignObject, StitchDocument } from "../../types";
import { emptyDoc } from "../../store";
import { alignMinJump, askImportMinJump, importJumpText, minJumpSummary, setImportJumpOpener } from "./importMinJump";
import { setLanguage } from "./i18n";
import it from "./it.json";
import en from "./en.json";

const obj = (id: string, minJump?: number): DesignObject =>
  ({ id, name: id, thread: "t", visible: true, paths: [], stitch: { type: "running" }, ...(minJump === undefined ? {} : { minJump }) }) as unknown as DesignObject;
const design = (objects: DesignObject[], trim = 10): StitchDocument => ({ ...emptyDoc(), objects, machine: { ...emptyDoc().machine, trimDistance: trim } });

// what the file carries
check(minJumpSummary([obj("a"), obj("b")]) === null, "no object with a minimum jump: nothing to ask");
const one = minJumpSummary([obj("a", 3), obj("b")])!;
check(one.n === 1 && one.min === 3 && one.max === 3, "one object with 3 mm");
const many = minJumpSummary([obj("a", 3), obj("b", 3), obj("c")])!;
check(many.n === 2 && many.min === 3 && many.max === 3, "two objects with the same 3 mm");
const range = minJumpSummary([obj("a", 1.5), obj("b", 3), obj("c", 2)])!;
check(range.n === 3 && range.min === 1.5 && range.max === 3, "three objects from 1.5 to 3 mm");

// «Align»: the minimum jump goes, nothing else changes
const aligned = alignMinJump([obj("a", 3), obj("b")]);
check(aligned.every((o) => o.minJump === undefined) && aligned.map((o) => o.id).join() === "a,b", "«Align» drops the minimum jump of every object");
check(JSON.stringify(alignMinJump([obj("b")])) === JSON.stringify([obj("b")]), "an object without one stays the same");

// the texts approved in rev 1993, Italian and British English
setLanguage("it");
check(importJumpText(many) === "2 oggetti hanno salto minimo 3 mm. Allineare ai valori del disegno?", "it: one value");
check(importJumpText(one) === "1 oggetto ha salto minimo 3 mm. Allinearlo ai valori del disegno?", "it: one object");
check(importJumpText(range) === "3 oggetti hanno salto minimo da 1,5 a 3 mm. Allineare ai valori del disegno?", "it: different values");
setLanguage("en");
check(importJumpText(many) === "2 objects have a minimum jump of 3 mm. Align them with the design's values?", "en: one value");
check(importJumpText(one) === "1 object has a minimum jump of 3 mm. Align it with the design's values?", "en: one object");
check(importJumpText(range) === "3 objects have a minimum jump from 1.5 to 3 mm. Align them with the design's values?", "en: different values");
const keys = ["title", "note", "align", "keep"].map((k) => `core.importJump.${k}`);
const itT = it as Record<string, string>, enT = en as Record<string, string>;
check(keys.every((k) => itT[k] && enT[k]), "title, note and both buttons in it and en");
check(itT["core.importJump.title"] === "Salto minimo dal file" && enT["core.importJump.title"] === "Minimum jump from the file", "the title");
check(itT["core.importJump.align"] === "Allinea" && enT["core.importJump.align"] === "Align", "«Allinea» / «Align»");
check(itT["core.importJump.keep"] === "Tieni quelli del file" && enT["core.importJump.keep"] === "Keep the file's", "«Tieni quelli del file» / «Keep the file's»");
check(
  itT["core.importJump.note"] === "Allineati, seguono la sezione Macchina del disegno (rasafilo sui salti oltre {trim} mm)." &&
    enT["core.importJump.note"] === "Aligned, they follow the design's Machine section (trim jumps over {trim} mm).",
  "the small line under it",
);

void (async () => {
  // the question, answered
  const file = design([obj("a", 3), obj("b")]);
  let asked = null as { text: string; trim: number } | null;
  setImportJumpOpener(async (text, trim) => ((asked = { text, trim }), true));
  let out = await askImportMinJump(file.objects, 12);
  check(!!asked && asked!.trim === 12 && out.every((o) => o.minJump === undefined), "«Align»: the objects come without the minimum jump; the note names the design's trim");
  setImportJumpOpener(async () => false);
  out = await askImportMinJump(file.objects, 10);
  check(out === file.objects, "«Keep the file's» (and Esc, ×): the objects as they are");
  asked = null;
  setImportJumpOpener(async (text, trim) => ((asked = { text, trim }), true));
  out = await askImportMinJump([obj("a"), obj("b")], 10);
  check(asked === null && out.length === 2, "nothing to ask: no window");
  setImportJumpOpener(null);
  // no window (Node): the file's values stay
  out = await askImportMinJump(file.objects, 10);
  check(out === file.objects, "without a window the file's values stay");

  done("j domanda salto minimo import");
})();
