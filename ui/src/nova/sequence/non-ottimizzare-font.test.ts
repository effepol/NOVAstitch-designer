// Module m, B96 + B100 (module 0, #656 after q's #639): a font marked «Non ottimizzare» (font.noOptimize, q's switch in
// the Font Creator) and Ottimizza. The lettering «HOTEL» in that font, its columns with the font's starts, ends and trims,
// and the font's letters given to Ottimizza (authors): after Ottimizza the same stitches, point by point, alone and next to
// another lettering «Anna» in a font not marked (which Ottimizza may sew as it likes).
// nf.1 born «Non ottimizzare»; nf.2 alone: the same stitches; nf.3 next to «Anna»: the same stitches, its starts, ends and
// trims kept (withoutFontEnds would take them off a free one).

import { check, done } from "../core/testkit";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { emptyDoc } from "../../store";
import { satin } from "../font-creator/fontkit";
import { letteringFont, readFontFile } from "../font-creator/nsdFont";
import { DEFAULT_TEXT, layoutLettering, type TextSpec } from "../../lib/text";
import { optimizerEngine } from "../optimizer/optimizerEngine";
import { planWith, stradaAAnswer } from "../optimizer/stradaAEngine";
import type { AuthorLetters } from "../optimizer/lettereAutore";

const eng = optimizerEngine();
const enc = new TextEncoder();
// two columns a letter, the font's start and end on each, a trim after the first
const column = (id: string, a: Vec2, b: Vec2, trim: boolean) => ({ ...satin(id, a[0], a[1], b[0], b[1], 1.5), thread: "filo", start: b, end: a, ...(trim ? { trimAfter: true } : {}) });
const fontOf = (key: string, chars: string, more: object) =>
  letteringFont(readFontFile(enc.encode(JSON.stringify({
    version: 1, content: "font", name: "x", threads: [], objects: [],
    font: { id: `org.example.${key}`, rev: 1, name: key, capHeight: 10, minScale: 0.5, maxScale: 2, space: 4, direction: "ltr", threads: [{ id: "filo", name: "", color: "#000000" }], ...more,
      glyphs: [...new Set(chars)].map((name) => ({ name, advance: 8, objects: [column("p", [1, 0], [1, -9], true), column("q", [6, -9], [6, 0], false)] })) },
    nova: { schemaVersion: 1, app: { name: "x", version: "1" } },
  }))), `nsd:${key}`);
const marked = fontOf("pieno", "HOTEL", { noOptimize: true });
const plain = fontOf("normale", "Ana", {});
const spec = (group: string, content: string, font: string, at: Vec2) => ({ ...DEFAULT_TEXT, group, content, font, size: 10, anchor: at, thread: "filo", borderThread: "filo" }) as unknown as TextSpec;
void (async () => {
const hotel = await layoutLettering(spec("h", "HOTEL", "nsd:pieno", [10, 20]), marked);
const anna = await layoutLettering(spec("a", "Anna", "nsd:normale", [10, 60]), plain);
const docOf = (objects: DesignObject[]): StitchDocument => ({ ...emptyDoc(), threads: [{ id: "filo", name: "Nero", color: "#000000", brand: "", code: "" }], objects });
const authorsOf = (objs: DesignObject[]): AuthorLetters => {
  const out: AuthorLetters = new Map();
  for (const o of objs) {
    const g = out.get(o.text!.group) ?? new Map<number, DesignObject[]>();
    g.set(o.text!.letter!, [...(g.get(o.text!.letter!) ?? []), o]);
    out.set(o.text!.group, g);
  }
  return out;
};
const ids = new Set(hotel.map((o) => o.id));
const stitches = (d: StitchDocument) => {
  const p = planWith(eng, d), out: string[] = [];
  for (let i = 0; i < p.objects.length; i++) if (!(p.flags[i] & 31) && ids.has(d.objects[p.objects[i]]?.id)) out.push(`${d.objects[p.objects[i]].id} ${p.coords[2 * i]} ${p.coords[2 * i + 1]}`);
  return out;
};

// nf.1
check(hotel.length === 10 && hotel.every((o) => o.nova?.noOptimize === true && o.start && o.end), `nf.1 «HOTEL» in a font marked: born «Non ottimizzare», the font's starts and ends (${hotel.length} objects)`);
check(anna.length > 0 && anna.every((o) => o.nova?.noOptimize === undefined), "nf.1 «Anna» in a font not marked: Libero");

// nf.2, nf.3
for (const [name, more] of [["nf.2 alone", []], ["nf.3 next to «Anna»", anna]] as const) {
  const doc = docOf([...hotel, ...more]);
  const r = stradaAAnswer(eng, { doc, authors: authorsOf([...hotel, ...more]) }), out = r.report.verdict.keep === "before" ? doc : r.doc;
  const was = stitches(doc), now = stitches(out);
  check(was.length > 50 && was.join() === now.join(), `${name}: the same stitches, point by point, ${was.length} and ${now.length} (${r.report.verdict.keep})`);
  const mine = out.objects.filter((o) => ids.has(o.id));
  const same = (o: DesignObject) => { const h = hotel.find((x) => x.id === o.id)!; return JSON.stringify([o.start, o.end, !!o.trimAfter, o.paths]) === JSON.stringify([h.start, h.end, !!h.trimAfter, h.paths]); };
  check(mine.length === hotel.length && mine.every(same), `${name}: its starts, ends, trims and shapes as the font gave them`);
}
done("Non ottimizzare: un font segnato e Ottimizza (revisione di 0, #656)");
})();
