// Module k: a lettering «a rami» for the tests of other modules (module b's markers, 06/12). Test use only
// (it builds its glyphs with the test kit, in Node).
//
// «ciao» laid out as the layout of an embroidery font makes it (each object with the spec, text.letter
// from 1 and text.glyph), then sewn by the text pass (letteringPass), as it is in the document:
// - the i is an L (two columns in one go): the font's order, unchanged, no link;
// - c, a and o are an H (three columns, not in one go): sewn as a group, with links inside (isLetterLink).
// Letters 9 mm apart, 10 mm tall, baseline at y = 10, from x = 0.

import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import type { TextNova, TextSpec } from "../../lib/text";
import { satin } from "./fontkit";
import { letteringPass } from "./lettering";

const L = () => [satin("s", 0, 0, 0, 10, 1.6), satin("f", 0, 10, 6, 10, 1.6)];
const H = () => [satin("l", 0, 0, 0, 10, 1.6), satin("r", 6, 0, 6, 10, 1.6), satin("b", 0, 5, 6, 5, 1.6)];

/** The objects of a lettering as the layout makes them, before the text pass. */
export function laidLettering(content = "ciao", group = "k.fixture", nova?: TextNova): { spec: TextSpec; objs: DesignObject[] } {
  const spec = { group, content, font: "k.fixture", size: 10, ...(nova ? { nova } : {}) } as unknown as TextSpec;
  const chars = [...content].filter((c) => c !== " ");
  const objs = chars.flatMap((c, i) =>
    (c === "i" ? L() : H()).map((o) => ({
      ...o,
      id: `${group}-${i + 1}${o.id}`,
      name: `${c} ${o.name}`,
      paths: o.paths.map((sp) => ({ ...sp, nodes: sp.nodes.map((n) => ({ ...n, p: [n.p[0] + i * 9, n.p[1]] as Vec2 })) })),
      text: { ...spec, letter: i + 1, glyph: c },
    }) as DesignObject),
  );
  return { spec, objs };
}

/** A document with the lettering sewn as in the program (the text pass run: the letters kept for k.lettering.setEnds). */
export function letteringDoc(content = "ciao", group = "k.fixture", nova?: TextNova): { doc: StitchDocument; group: string } {
  const { spec, objs } = laidLettering(content, group, nova);
  return { doc: { objects: letteringPass(spec, objs).objs } as unknown as StitchDocument, group };
}
