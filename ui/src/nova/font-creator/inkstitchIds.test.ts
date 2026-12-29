// Module k (Font Creator): the glyph files load in Ink/Stitch (the human decision-maker, 04/12: «puoi creare
// font che puoi importare in Ink/Stitch»). Tried with Ink/Stitch's own code: a font saved with an
// element of a glyph without an id did not load (lettering/glyph.py asks every element for its id,
// and the official fonts have one on each). Now every element of every glyph has its own id,
// in ltr.svg and rtl.svg, unique in the file; the ids the font had stay as they were.

import { check, done } from "../core/testkit";
import { setLanguage } from "../core/i18n";
import { fillRect, memStore, satin, wasmEngine } from "./fontkit";
import { emptyGlyph, newFont, type FontProject } from "./model";
import { saveFont } from "./folder";
import { makeRtl } from "./tools";
import { withIds } from "./svgFont";
import type { DesignObject } from "../../types";

const dec = new TextDecoder();
const se = (o: DesignObject, s: [number, number], e: [number, number]): DesignObject => ({ ...o, start: s, end: e });

/** The elements inside the glyph layers: their tag and id (null: none). */
function glyphElements(svg: string): { tag: string; id: string | null }[] {
  const out: { tag: string; id: string | null }[] = [];
  for (const layer of svg.split(/<g inkscape:groupmode="layer"/).slice(1)) {
    const body = layer.slice(layer.indexOf(">") + 1);
    for (const m of body.matchAll(/<([A-Za-z][\w:.-]*)((?:\s[^>]*?)?)\/?>/g)) out.push({ tag: m[1], id: /\sid="([^"]*)"/.exec(m[2])?.[1] ?? null });
  }
  return out;
}

(async () => {
  setLanguage("it");
  // the helper alone
  check(withIds('<g inkscape:label="X"><path d="M0 0"/><g id="keep"><title>t</title></g></g>', "u41") === '<g id="u41-e1" inkscape:label="X"><path id="u41-e2" d="M0 0"/><g id="keep"><title id="u41-e3">t</title></g></g>', "withIds: an id to each element without one, the others as they were");

  let f: FontProject = newFont();
  f.info = { ...f.info, name: "Prova Ink", font_license: "OFL" };
  const g = (ch: string, objects: DesignObject[]) => (f = { ...f, glyphs: { ...f.glyphs, [ch]: { ...emptyGlyph(), status: "done", objects } } });
  g("H", [se(satin("l", 1, 0, 1, -15, 2), [1, 0], [1, -15]), satin("b", 2, -7.5, 8, -7.5, 1.2), se(satin("r", 9, -15, 9, 0, 2), [9, -15], [9, 0])]);
  g("A", [se(satin("l", 0.6, 0, 5.6, -15, 2), [0.6, 0], [5.6, -15]), satin("r", 5.6, -15, 10.6, 0, 1.6), se(satin("b", 3.2, -5, 8, -5, 1), [3.2, -5], [8, -5])]);
  g("o", [se(fillRect("o", 1, -10, 8, 10, 45), [1, 0], [9, 0])]);
  g("n", [se(satin("l", 1, 0, 1, -10, 1.8), [1, 0], [1, -10]), se(satin("r", 8, -10, 8, 0, 1.8), [8, -10], [8, 0])]);
  f = makeRtl(f);
  const store = memStore();
  const r = await saveFont(f, store, wasmEngine);
  check(r.ok && r.files.includes("ltr.svg") && r.files.includes("rtl.svg"), "a font of four letters, with its right-to-left version, saved");

  for (const file of ["ltr.svg", "rtl.svg"]) {
    const svg = dec.decode(store.files.get(`FONT/Prova Ink/${file}`)!);
    const els = glyphElements(svg);
    const without = els.filter((e) => !e.id);
    check(els.length > 20 && !without.length, `${file}: every element of every glyph has an id (${els.length} elements, ${without.length} without: ${without.map((e) => e.tag).join(", ") || "none"})`);
    const ids = [...svg.matchAll(/\sid="([^"]*)"/g)].map((m) => m[1]);
    const twice = ids.filter((x, i) => ids.indexOf(x) !== i);
    check(!twice.length, `${file}: every id once in the file (${twice.slice(0, 3).join(", ") || "none twice"})`);
    check(/id="GlyphLayer-u41"/.test(svg) && /id="u41-1"/.test(svg), `${file}: the ids it had stay (the glyph layers, the objects)`);
  }

  done("the glyph files load in Ink/Stitch: an id on every element");
})();
