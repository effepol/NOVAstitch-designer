// Module q (B55, PR 2): in a lettering, the letters whose font has a recipe are sewn by it. Not when the lettering chose
// the start or the end of the letter, or the rule «near»/«far»; nor when its objects are no longer the font's, one for one
// (colours sorted, auto-satin). A font without recipes is laid out as before.
//
// A recipe must never cost a trim: two letters that are sewn on without one stay so (rev 2523).

import type { LetterPlace } from "../../../lib/textLayout";
import type { DesignObject, LetterPiece, Vec2 } from "../../../types";
import { pointOf, refOf, type LetteringNova, type PlacedLetter } from "../lettering";
import { endsOf } from "../rtl";
import { applyRecipe } from "./apply";

/** Two letters this near are sewn on without a trim, surely (mm; the engine's own limit is 3, from stitch to stitch). */
const SEWN_ON = 2.8;
/** Farther than this they are trimmed, surely. */
const TRIMMED = 3.2;

const dist = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** The start and the end the font sets by hand, on the letter as laid out. */
export function fontEnds(l: PlacedLetter, at: LetterPlace | undefined): Pick<PlacedLetter, "font"> {
  const { start, end } = at?.glyph ?? {};
  if (!at || (!start && !end)) return {};
  const on = (p: typeof start) => {
    const o = p && l.objs.find((x) => at.ids.get(x.id) === p.object);
    return (o && pointOf([o], { piece: 0, t: p.t })) ?? undefined;
  };
  return { font: { start: on(start), end: on(end) } };
}

/** What the recipe changes on each piece, to sew the letter without it (NSD standard, objects[].nova.letterPiece). */
function letterPieces(l: PlacedLetter, at: LetterPlace): Map<string, LetterPiece> {
  const last = l.objs.length - 1;
  return new Map(
    l.objs.map((o, piece) => {
      const here = at.ids.get(o.id);
      // a point of the font's own, or one set on its first or last object
      const t = (side: "start" | "end", k: number) => {
        const p = at.glyph[side];
        if (p) return p.object === here ? p.t : undefined;
        return piece === k && o[side] ? refOf([o], o[side])?.t : undefined;
      };
      const start = t("start", 0);
      const end = t("end", last);
      return [o.id, { piece, ...(start !== undefined ? { start } : {}), ...(end !== undefined ? { end } : {}), ...(o.link ? { link: o.link } : {}), ...(o.trimAfter ? { trimAfter: true } : {}) }];
    }),
  );
}

/** A letter by its recipe; null: it has none that counts here. */
function sewn(l: PlacedLetter, nova: LetteringNova, at: LetterPlace | undefined): DesignObject[] | null {
  const route = at?.glyph.route;
  if (!at || !route || !at.asFont) return null;
  const m = nova.manual?.[l.letter];
  if (m && m.char === l.char && (m.start || m.end)) return null;
  const here = new Map([...at.ids].map(([id, font]) => [font, id]));
  const out = applyRecipe(l.objs, route, (id) => here.get(id) ?? "", at.place);
  if (!out) return null;
  const pieces = letterPieces(l, at);
  return out.map((o) => (pieces.has(o.id) ? { ...o, nova: { ...o.nova, letterPiece: pieces.get(o.id) } } : o));
}

/** The letters as sewn: by their recipe where it counts and costs no trim, else as `byRule`. */
export function byRecipe(letters: PlacedLetter[], byRule: DesignObject[][], nova: LetteringNova, places: ReadonlyMap<number, LetterPlace>): DesignObject[][] {
  if ((nova.ends ?? "font") !== "font") return byRule;
  const recipe = letters.map((l) => sewn(l, nova, places.get(l.letter)));
  if (!recipe.some(Boolean)) return byRule;
  // a link chosen for the whole lettering: every letter is trimmed, jumped or joined, near or not
  if (!nova.link) keepJoints(byRule, recipe);
  return byRule.map((objs, i) => recipe[i] ?? objs);
}

/** Takes away (null) the recipes that would put a trim, or a longer thread than SEWN_ON, where two letters are sewn on. */
export function keepJoints(byRule: DesignObject[][], recipe: (DesignObject[] | null)[]): void {
  const ends = (objs: DesignObject[]) => {
    const s = objs.filter((o) => o.visible !== false && endsOf(o));
    return s.length ? { start: endsOf(s[0])![0], end: endsOf(s[s.length - 1])![1] } : null;
  };
  type Ends = ReturnType<typeof ends>;
  const rule = byRule.map(ends);
  const own = recipe.map((r) => r && ends(r));
  const at = (i: number): Ends => (recipe[i] ? own[i] : rule[i]);
  const way = (a: Ends, b: Ends) => (a && b ? dist(a.end, b.start) : 0);
  // each turn takes a recipe away, so it ends
  for (let i = 1; i < byRule.length; ) {
    const was = way(rule[i - 1], rule[i]);
    const fine = (d: number) => was > TRIMMED || d <= SEWN_ON || d <= was + 1e-6;
    if (fine(way(at(i - 1), at(i)))) {
      i++;
      continue;
    }
    // one of the two is enough, when it is
    if (recipe[i - 1] && fine(way(rule[i - 1], at(i)))) recipe[i - 1] = null;
    else if (recipe[i] && fine(way(at(i - 1), rule[i]))) recipe[i] = null;
    else recipe[i - 1] = recipe[i] = null;
    // the joint before has changed too
    i = Math.max(1, i - 1);
  }
}
