// Module q (B124, decision of the human decision-maker, rev 2748): in a lettering each letter meets the next one where it is
// best, at any point of its columns, and the columns are divided anew for it, at every change of the lettering. Module r's
// joinRoutes proposes by the points; the engine measures every word, and a word is changed only where it is better: never a
// trim, a jump or a thread more. A letter that isn't all satin columns, or whose start or end was moved by hand, stays.
//
// The answer depends on the lettering and the design only: the same text gives the same stitches however it was written.

import type { TextPassContext } from "../../core/textPasses";
import type { TextSpec } from "../../../lib/text";
import type { LetterPlace } from "../../../lib/textLayout";
import type { EmbroideryGlyph } from "../../../lib/fonts";
import { FLAG, type DesignObject, type StitchDocument, type Vec2 } from "../../../types";
import { machineOf } from "../../optimizer/doc";
import { gapOf, sidesOf, type Sides } from "../../optimizer/giunte";
import { unsewn } from "../../optimizer/planMeasure";
import { letteringPass, lettersOf, ownedElsewhere, pointOf, type LetteringNova, type PlacedLetter } from "../lettering";
import { endsOf } from "../rtl";
import { columnsOf, stepsOfRoute } from "./divideRecipe";
import type { DivideColumn, DividedRoute } from "./divide";
import { piecesOf } from "./hand";
import { placed, runJoin, type JoinAsk, type JoinRunner, type Place } from "./joinRun";
import { recipesOf } from "./letters";
import { betterWords, measure, perfect, type Planner } from "./measured";
import { hiddenWay } from "./recipes";

/** The columns a letter may have here: in a word only a few of its routes are asked for. */
const COLUMNS = 12;
/** A word longer than this is sewn as its font says: a sheet with every letter of a font. */
const LONG = 40;

/** A letter's columns, and a name for them that is the same wherever the letter comes back. */
interface Known {
  key: string;
  columns: DivideColumn[] | null;
  /** Its pieces: without the font's runs under the columns, that a new route takes the place of. */
  pieces: DesignObject[];
}
const known = new WeakMap<EmbroideryGlyph, Known>();
const names = new Map<string, string>();
function columnsIn(glyph: EmbroideryGlyph): Known {
  let k = known.get(glyph);
  if (!k) {
    const pieces = piecesOf(glyph.objects);
    const columns = columnsOf(pieces, COLUMNS);
    const text = JSON.stringify(columns);
    if (!names.has(text)) names.set(text, `c${names.size}`);
    known.set(glyph, (k = { key: names.get(text)!, columns, pieces }));
  }
  return k;
}

function placeOf(at: LetterPlace): Place {
  const [o, x, y] = [at.place([0, 0]), at.place([1, 0]), at.place([0, 1])];
  return [x[0] - o[0], x[1] - o[1], y[0] - o[0], y[1] - o[1], o[0], o[1]];
}
function back([a, b, c, d, e, f]: Place, [x, y]: Vec2): Vec2 {
  const det = a * d - b * c;
  return [(d * (x - e) - c * (y - f)) / det, (a * (y - f) - b * (x - e)) / det];
}

/** The words where a divided column would keep a part without stitches, on the engine's plan, by the net of «Ottimizza»
 *  (B127): trims and thread in sight do not show it. `whole`: the letters' pieces, undivided. */
export async function wordsBare(doc: StitchDocument, whole: PlacedLetter[], sewn: PlacedLetter[], divided: boolean[], word: number[], plan: Planner): Promise<Set<number>> {
  const mine = (all: PlacedLetter[]) => all.flatMap((l, i) => (divided[i] ? l.objs : []));
  const [was, now] = [mine(whole), mine(sewn)];
  const [a, b] = await Promise.all([was, now].map((objects) => plan({ ...doc, objects })));
  const missing = new Set(unsewn({ objects: was, plan: a }, { objects: now, plan: b }).filter((o) => o.missing).map((o) => o.id));
  return new Set(whole.flatMap((l, i) => (divided[i] && l.objs.some((o) => missing.has(o.id)) ? [word[i]] : [])));
}

/** The needle may fall a little beyond the point asked for (pull compensation): a passage planned at the machine's own limit
 *  could be trimmed (mm; measured, B137). */
const SPARE = 0.25;

/** Where a letter is left for the next one, in the design: the side of the column, and the one across it. */
interface Gate {
  out: Vec2;
  across: Vec2;
}

/** The routes with the letters meeting side to side (module r, B188): each comes in at the side that faces the letter before,
 *  under its first column, and leaves its last one at the side that faces the next. `gates`: where each is left. */
function sideToSide(found: (DividedRoute | null)[], row: JoinAsk[], columns: ReadonlyMap<string, DivideColumn[]>): { routes: (DividedRoute | null)[]; gates: (Gate | null)[] } {
  const routes = found.map((r) => r && { ...r, steps: [...r.steps] });
  const gates: (Gate | null)[] = row.map(() => null);
  const besides = (i: number, p: Vec2): Sides => sidesOf(columns.get(row[i].key)!, [p])[0];
  for (let i = 1; i < row.length; i++) {
    const [a, b] = [found[i - 1], found[i]];
    if (row[i - 1].word !== row[i].word || (!a && !b)) continue;
    const [pa, pb] = [placed(row[i - 1].place), placed(row[i].place)];
    const [end, first] = [a?.steps[a.steps.length - 1].end, b?.steps[0]];
    const outs = end && !row[i - 1].hand?.end ? besides(i - 1, end).outs.map(pa) : [pa(end ?? row[i - 1].now.end)];
    const start = first && (first.via?.[0] ?? first.start);
    const ins = start && !row[i].hand?.start ? besides(i, start).ins.map(({ p, side }) => ({ p: pb(p), side: pb(side) })) : [pb(start ?? row[i].now.start)].map((p) => ({ p, side: p }));
    const { out, in: into } = gapOf(outs, ins);
    if (into !== ins[0].p) routes[i]!.steps[0] = { ...first!, via: [back(row[i].place, into), ...(first!.via ?? [first!.start])] };
    if (out === outs[0]) continue;
    const steps = routes[i - 1]!.steps;
    const last = steps[steps.length - 1];
    if (!last.span) steps[steps.length - 1] = { ...last, end: back(row[i - 1].place, out) };
    gates[i - 1] = { out, across: outs[out === outs[1] ? 2 : 1] };
  }
  return { routes, gates };
}

/** The last needle of each letter, on the engine's plan. */
async function lastNeedles(doc: StitchDocument, letters: DesignObject[][], plan: Planner): Promise<Vec2[]> {
  const of = letters.flatMap((objs, i) => objs.map(() => i));
  const p = await plan({ ...doc, objects: letters.flat() });
  const out: Vec2[] = [];
  for (let i = 0; i < p.flags.length; i++) if (!(p.flags[i] & (FLAG.COMMANDS | FLAG.TIE)) && of[p.objects[i]] !== undefined) out[of[p.objects[i]]] = [p.coords[2 * i], p.coords[2 * i + 1]];
  return out;
}

/** A letter that ends with a stretch of a column: the engine has no end for it. Where it ends across from its gate the stretch
 *  has its sides turned: the same rows, begun from the other side. Only where the plan then ends there. */
async function turnedEnds(doc: StitchDocument, letters: DesignObject[][], gates: (Gate | null)[], plan: Planner): Promise<DesignObject[][]> {
  const far = (p: Vec2 | undefined, g: Gate) => !!p && Math.hypot(p[0] - g.out[0], p[1] - g.out[1]) > Math.hypot(p[0] - g.across[0], p[1] - g.across[1]);
  // a stretch alone could not tell which sides were the column's own (wholeColumn)
  const may = letters.map((objs, i) => !!gates[i] && !!objs.at(-1)?.span && objs.filter((o) => o.visitOf === objs.at(-1)!.visitOf).length > 1);
  if (!may.some(Boolean)) return letters;
  const was = await lastNeedles(doc, letters, plan);
  const turn = may.map((x, i) => x && far(was[i], gates[i]!));
  if (!turn.some(Boolean)) return letters;
  const flip = (o: DesignObject) => ({ ...o, stitch: { ...o.stitch, swapRails: !(o.stitch as { swapRails?: boolean }).swapRails } }) as DesignObject;
  const turned = letters.map((objs, i) => (turn[i] ? [...objs.slice(0, -1), flip(objs[objs.length - 1])] : objs));
  const now = await lastNeedles(doc, turned, plan);
  return letters.map((objs, i) => (turn[i] && !far(now[i], gates[i]!) ? turned[i] : objs));
}

/** `objs` (the lettering as sewn so far) with the words that meet better; `laid`: as the layout gave them. */
export async function joinedPass(spec: TextSpec, laid: DesignObject[], objs: DesignObject[], ctx: TextPassContext, doc: StitchDocument, plan: Planner, run: JoinRunner = runJoin): Promise<DesignObject[]> {
  const places = ctx.letters;
  const [letters, now] = [lettersOf(laid), lettersOf(objs)?.map((l) => l.objs)];
  const nova = (objs[0]?.text?.nova ?? spec.nova ?? {}) as LetteringNova;
  const before = ctx.before as DesignObject[] | undefined;
  if (!places || !letters || now?.length !== letters.length || (nova.ends ?? "font") !== "font" || nova.link || ownedElsewhere(spec, ctx.doc as StitchDocument | undefined) || before?.some((o) => o.locked)) return objs;
  const columns = new Map<string, DivideColumn[]>();
  const row: JoinAsk[] = [];
  /** The font asks for a trim after the letter, whatever comes next. */
  const cutAfter: boolean[] = [];
  for (const [i, l] of letters.entries()) {
    const at = places.get(l.letter);
    const seen = now[i].filter((o) => o.visible !== false);
    const [a, b] = [seen[0] && endsOf(seen[0]), seen.length ? endsOf(seen[seen.length - 1]) : null];
    if (!at || !a || !b) return objs;
    const place = placeOf(at);
    const c = columnsIn(at.glyph);
    const manual = nova.manual?.[l.letter];
    // the font asks for a trim or a jump after it: its end is the font's
    const divide = !!c.columns && at.asFont && !(manual && manual.char === l.char) && (at.link === undefined || at.link === "join") && Math.abs(place[0] * place[3] - place[1] * place[2]) > 1e-9;
    if (divide) columns.set(c.key, c.columns!);
    const point = (p: EmbroideryGlyph["start"]) => {
      const o = p && at.glyph.objects.find((x) => x.id === p.object);
      return (o && pointOf([o], { piece: 0, t: p.t })) ?? undefined;
    };
    const [start, end] = [point(at.glyph.start), point(at.glyph.end)];
    const steps = at.glyph.route;
    cutAfter.push(!!at.glyph.objects.at(-1)?.trimAfter);
    row.push({
      key: c.key,
      divide,
      place,
      word: at.word,
      now: { start: back(place, a[0]), end: back(place, b[1]), ...(steps && now[i].some((o) => o.nova?.letterPiece) ? { run: hiddenWay(steps) } : {}) },
      ...(start || end ? { hand: { ...(start ? { start } : {}), ...(end ? { end } : {}) } } : {}),
    });
  }
  const long = new Map<number, number>();
  for (const { word } of row) long.set(word, (long.get(word) ?? 0) + 1);
  for (const l of row) if (long.get(l.word)! > LONG) l.divide = false;
  // nothing to choose: a trim on both sides of the letter, as the font asks; a word the engine already sews with none
  const meets = (i: number) => row[i + 1]?.word === row[i]?.word && !cutAfter[i];
  for (const [i, l] of row.entries()) if (!meets(i) && !meets(i - 1)) l.divide = false;
  for (const w of long.keys()) {
    const mine = row.flatMap((l, i) => (l.word === w ? [i] : []));
    if (mine.some((i) => row[i].divide) && perfect(await measure(doc, mine.map((i) => now[i]), plan))) for (const i of mine) row[i].divide = false;
  }
  if (!row.some((l) => l.divide)) return objs;
  const found = await run(row, columns, machineOf(doc).sewThrough - SPARE);
  const { routes, gates } = sideToSide(found, row, columns);
  const steps = routes.map((r, i) => (r && stepsOfRoute(r, columnsIn(places.get(letters[i].letter)!.glyph).pieces)) ?? undefined);
  if (!steps.some(Boolean)) return objs;
  const clean = letters.map((l): PlacedLetter => {
    const at = places.get(l.letter)!;
    const pieces = new Set(columnsIn(at.glyph).pieces.map((o) => o.id));
    return { ...l, objs: l.objs.filter((o) => pieces.has(at.ids.get(o.id) ?? "")) };
  });
  const ways = recipesOf(clean, nova, places, steps)?.map((x, i) => (steps[i] ? x : null));
  if (!ways?.some(Boolean)) return objs;
  const straight = lettersOf(letteringPass(spec, laid, before, ctx.doc as StitchDocument | undefined, places, ways).objs)!;
  const ended = await turnedEnds(doc, straight.map((l) => l.objs), gates.map((g, i) => (ways[i] ? g : null)), plan);
  const sewn = straight.map((l, i) => ({ ...l, objs: ended[i] }));
  const bare = await wordsBare(doc, clean, sewn, ways.map(Boolean), row.map((l) => l.word), plan);
  const other = now.map((objs, i) => (ways[i] && !bare.has(row[i].word) ? sewn[i].objs : objs));
  return (await betterWords(doc, now, other, row.map((l) => l.word), plan)).flat();
}
