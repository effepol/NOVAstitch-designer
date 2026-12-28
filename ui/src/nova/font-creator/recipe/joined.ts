// Module q (B124, decision of the human decision-maker, rev 2748): in a lettering each letter meets the next one where it is
// best, at any point of its columns, by the routes its font has for it (joins.ts), at every change of the lettering. Module r's
// joinText proposes by the points, each word from its first letter or from its last (rev 2773); the engine measures every word,
// and a word is changed only where it is better: never a trim, a jump or a thread more. A letter without routes in
// its font, or whose start or end was moved by hand, stays. The dot of an i is sewn from its body and back (rev 2777).
//
// The answer depends on the lettering and the design only: the same text gives the same stitches however it was written.

import type { TextPassContext } from "../../core/textPasses";
import type { TextSpec } from "../../../lib/text";
import type { LetterPlace } from "../../../lib/textLayout";
import type { EmbroideryGlyph } from "../../../lib/fonts";
import { FLAG, type DesignObject, type StitchDocument, type Vec2 } from "../../../types";
import { isOver, limitOf } from "../../core/trattoScoperto";
import { groupParts } from "../../optimizer/gruppo";
import { gapOf, sidesOf, type Sides } from "../../optimizer/giunte";
import { tellUnread } from "../../optimizer/tableLog";
import { MIN_MISSING, unsewn } from "../../optimizer/planMeasure";
import { baseLetters, keepBase, letteringPass, lettersOf, ownedElsewhere, pointOf, type LetteringNova, type PlacedLetter } from "../lettering";
import { endsOf } from "../rtl";
import { columnsOf, stepsOfRoute } from "./columns";
import type { DivideColumn, DividedRoute } from "./divide";
import { piecesOf } from "./hand";
import { placed, runJoin, type JoinAsk, type JoinRunner, type JoinShape, type Place } from "./joinRun";
import { tableOf, type FontJoins } from "./joins";
import { recipesOf } from "./letters";
import { betterWords, measure, perfect, type Planner } from "./measured";
import { hiddenWay } from "./recipes";
import type { RouteStep } from "./types";

/** The columns a letter may have here: in a word only a few of its routes are asked for. */
const COLUMNS = 12;
/** A word longer than this is sewn as its font says: a sheet with every letter of a font. */
const LONG = 40;
/** How many times a word is tried again without the letters that spoil it. */
const ROUNDS = 4;

/** A letter's shape, and a name for it that is the same wherever the letter comes back. */
interface Known {
  key: string;
  shape: JoinShape | null;
  /** The font has routes, none for its columns as they are now. */
  unread: boolean;
  /** Its pieces: without the font's runs under the columns, that a new route takes the place of. */
  pieces: DesignObject[];
}
const known = new WeakMap<EmbroideryGlyph, Known>();
const names = new Map<string, string>();
function shapeOf(glyph: EmbroideryGlyph): Known {
  let k = known.get(glyph);
  if (!k) {
    const pieces = piecesOf(glyph.objects);
    const { joins } = glyph;
    const columns = joins ? columnsOf(pieces, COLUMNS) : null;
    const table = columns && tableOf(joins!, columns);
    const body = columns && bodyOf(pieces, columns, joins!);
    const shape = columns && (table || body) ? { columns, ...(table ? { table } : {}), ...(body ? { body } : {}) } : null;
    const text = JSON.stringify(shape && [columns, !!table, body?.ids]);
    if (!names.has(text)) names.set(text, `c${names.size}`);
    known.set(glyph, (k = { key: names.get(text)!, shape, unread: !!columns && !shape, pieces }));
  }
  return k;
}

/** The letter without its one dot or accent, with its own routes: a word may begin or end in the sign (rev 2800). */
export function bodyOf(pieces: DesignObject[], columns: DivideColumn[], joins: FontJoins): JoinShape["body"] {
  const part = groupParts(pieces);
  const of = columns.map((c) => part.get(c.id));
  if (new Set(of).size !== 2) return undefined;
  // the smaller one is the sign: the accent alone may have its routes too, as a letter of the font
  const wide = ({ left, right }: DivideColumn) => {
    const [x, y] = [0, 1].map((k) => [...left, ...right].map((p) => p[k]));
    return Math.hypot(Math.max(...x) - Math.min(...x), Math.max(...y) - Math.min(...y));
  };
  for (const sign of [...columns].sort((a, b) => wide(a) - wide(b))) {
    const i = columns.indexOf(sign);
    if (of.filter((n) => n === of[i]).length > 1) continue;
    const rest = columns.filter((c) => c !== sign);
    const table = tableOf(joins, rest);
    if (table) return { ids: rest.map((c) => c.id), table };
  }
  return undefined;
}

function placeOf(at: LetterPlace): Place {
  const [o, x, y] = [at.place([0, 0]), at.place([1, 0]), at.place([0, 1])];
  return [x[0] - o[0], x[1] - o[1], y[0] - o[0], y[1] - o[1], o[0], o[1]];
}
function back([a, b, c, d, e, f]: Place, [x, y]: Vec2): Vec2 {
  const det = a * d - b * c;
  return [(d * (x - e) - c * (y - f)) / det, (a * (y - f) - b * (x - e)) / det];
}

/** Half a thread (mm): nearer than this to a stitch, the cloth does not show. */
const HALF_THREAD = 0.2;
/** A point under the stitches of a column other than `id`: where two columns cross, the end of one may stay under the other. */
function coveredBy([x, y]: Vec2, id: string, objs: readonly DesignObject[], { coords, flags, objects }: Awaited<ReturnType<Planner>>): boolean {
  const cut = FLAG.JUMP | FLAG.TRIM | FLAG.COLOR_CHANGE | FLAG.STOP | FLAG.END | FLAG.UNDERLAY | FLAG.TRAVEL;
  for (let i = 1; i < flags.length; i++) {
    if (objects[i] !== objects[i - 1] || (flags[i] | flags[i - 1]) & cut) continue;
    const o = objs[objects[i]];
    if (o.stitch.type !== "satin" || (o.visitOf ?? o.id) === id) continue;
    const [ax, ay] = [coords[2 * i - 2], coords[2 * i - 1]];
    const [dx, dy] = [coords[2 * i] - ax, coords[2 * i + 1] - ay];
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    if (Math.hypot(ax + dx * t - x, ay + dy * t - y) <= HALF_THREAD) return true;
  }
  return false;
}

/** The letters where a divided column would keep a part without stitches, on the engine's plan, by the net of «Ottimizza»
 *  (B127): trims and thread in sight do not show it. `whole`: the letters' pieces, undivided. */
export async function lettersBare(doc: StitchDocument, whole: PlacedLetter[], sewn: PlacedLetter[], divided: boolean[], plan: Planner): Promise<Set<number>> {
  const mine = (all: PlacedLetter[]) => all.flatMap((l, i) => (divided[i] ? l.objs : []));
  const [was, now] = [mine(whole), mine(sewn)];
  const [a, b] = await Promise.all([was, now].map((objects) => plan({ ...doc, objects })));
  const missing = new Set<string>();
  for (const o of unsewn({ objects: was, plan: a }, { objects: now, plan: b })) {
    if (o.missing && (!o.visits || o.lost.filter((p) => !coveredBy(p, o.id, now, b)).length >= MIN_MISSING)) missing.add(o.id);
  }
  return new Set(whole.flatMap((l, i) => (divided[i] && l.objs.some((o) => missing.has(o.id)) ? [i] : [])));
}

/** The passages between letters are planned twice: up to so much less than the limit (mm), and up to it. The needle may fall beyond the
 *  point asked for (pull compensation), and a passage planned at the limit be cut where a shorter one would be sewn. Only what is
 *  tried: which of the two is sewn the measure says, and where the thread is cut the engine. */
const AIMS = [0.25, 0];
/** The way to a dot is reckoned longer than it is sewn: so much past the limit it is tried without a trim (mm). As above: where
 *  the measure then finds a stretch over the limit, the letter is sewn again with the trim (Asked.apart). */
const TRY_DOT = 0.2;
/** One stitch longer than this from letter to letter goes by the edge it crosses: the needle adds to it, and the machine would trim (mm). */
const ONE_STITCH = 2.6;
/** A thread that is cut is sewn at least so far, in the letter as its font has it (mm). */
const TIED = 1.5;

/** Where a letter is left for the next one, in the design: the side of the column, and the one across it. */
interface Gate {
  out: Vec2;
  across: Vec2;
}

/** The routes with the letters meeting side to side (module r, B188): each comes in at the side that faces the letter before,
 *  under its first column, and leaves its last one at the side that faces the next. `gates`: where each is left. */
function sideToSide(found: (DividedRoute | null)[], row: JoinAsk[], shapes: ReadonlyMap<string, JoinShape>): { routes: (DividedRoute | null)[]; gates: (Gate | null)[] } {
  const routes = found.map((r) => r && { ...r, steps: [...r.steps] });
  const gates: (Gate | null)[] = row.map(() => null);
  const besides = (i: number, p: Vec2): Sides => sidesOf(shapes.get(row[i].key)!.columns, [p])[0];
  for (let i = 1; i < row.length; i++) {
    const [a, b] = [found[i - 1], found[i]];
    if (row[i - 1].word !== row[i].word || (!a && !b)) continue;
    const [pa, pb] = [placed(row[i - 1].place), placed(row[i].place)];
    const [end, first] = [a?.steps[a.steps.length - 1].end, b?.steps[0]];
    const outs = end && !row[i - 1].hand?.end ? besides(i - 1, end).outs.map(pa) : [pa(end ?? row[i - 1].now.end)];
    const start = first && (first.via?.[0] ?? first.start);
    const ins = start && !row[i].hand?.start ? besides(i, start).ins.map(({ p, side }) => ({ p: pb(p), side: pb(side) })) : [pb(start ?? row[i].now.start)].map((p) => ({ p, side: p }));
    const { out, in: into, side } = gapOf(outs, ins);
    if (into !== ins[0].p) {
      const edge = Math.hypot(into[0] - out[0], into[1] - out[1]) > ONE_STITCH ? [side] : [];
      const more = [...edge, into].map((p) => back(row[i].place, p));
      const { hop } = first!;
      routes[i]!.steps[0] = { ...first!, via: [...more, ...(first!.via ?? [first!.start])], ...(hop ? { hop: { ...hop, after: hop.after + more.length } } : {}) };
    }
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

/** The first stitches of a line, as many as hold the thread. */
function tied(line: Vec2[]): Vec2[] {
  let [n, mm] = [1, 0];
  while (n < line.length && mm < TIED) {
    mm += Math.hypot(line[n][0] - line[n - 1][0], line[n][1] - line[n - 1][1]);
    n++;
  }
  return line.slice(0, n);
}

/** The steps of a letter `size` times the font's, and how much thread goes to its dots and back (mm in the design): a dot too
 *  far for the machine to sew on has a trim before and after. */
function withDots(route: DividedRoute, steps: RouteStep[], size: number, sewn: number): { steps: RouteStep[]; dots: number } {
  /** The steps the thread is cut before: to a sign (`in`), and back from it, or from one the word begins in. */
  const cut = new Map<number, "in" | "back">();
  let dots = 0;
  const last = route.steps.length - 1;
  route.steps.forEach(({ object, hop }, i) => {
    if (!hop) return;
    // a word may begin in the sign, or end there: then there is one way only
    const begins = i === 1 && !route.steps[0].hop;
    const home = begins || i === last ? -1 : route.steps.findIndex((s, k) => k > i && s.object !== object);
    if (!isOver(hop.mm * size, sewn)) dots += (home < 0 ? 1 : 2) * hop.mm * size;
    else {
      if (!cut.has(i)) cut.set(i, begins ? "back" : "in");
      if (home > 0) cut.set(home, "back");
    }
  });
  if (!cut.size) return { steps, dots };
  return {
    steps: steps.map((s, i) => {
      const way = cut.get(i);
      if (!way) return s;
      const { via = [], ...rest } = s;
      // to the sign: the thread comes in under the letter's body, where the column sewn after covers it, and is cut there
      const enters = way === "in" && i < last ? tied(via.slice(0, route.steps[i].hop!.after + 1)) : [];
      return { ...rest, ...(enters.length > 1 ? { via: enters } : {}), link: "trim" };
    }),
    dots,
  };
}

/** `objs` (the lettering as sewn so far) with the words that meet better; `laid`: as the layout gave them. */
export async function joinedPass(spec: TextSpec, laid: DesignObject[], objs: DesignObject[], ctx: TextPassContext, doc: StitchDocument, plan: Planner, run: JoinRunner = runJoin): Promise<DesignObject[]> {
  const places = ctx.letters;
  const [letters, now] = [lettersOf(laid), lettersOf(objs)?.map((l) => l.objs)];
  const nova = (objs[0]?.text?.nova ?? spec.nova ?? {}) as LetteringNova;
  const before = ctx.before as DesignObject[] | undefined;
  if (!places || !letters || now?.length !== letters.length || (nova.ends ?? "font") !== "font" || nova.link || ownedElsewhere(spec, ctx.doc as StitchDocument | undefined) || before?.some((o) => o.locked)) return objs;
  return cutOver(doc, await metLetters({ spec, objs, ctx, places, letters, now, nova }, doc, plan, run), plan, (l) => places.get(l.letter)?.word);
}

/** Where the thread from a letter to the next is still in sight for longer than the design sews straight, it is cut (human
 *  decision-maker, rev 2896): the way between them may be shorter, and go on in sight along the next letter's underlay. */
async function cutOver(doc: StitchDocument, objs: DesignObject[], plan: Planner, wordOf: (l: PlacedLetter) => number | undefined): Promise<DesignObject[]> {
  const letters = lettersOf(objs);
  if (!letters) return objs;
  const out = letters.map((l) => l.objs);
  for (let a = 0, b = 0; a < letters.length; a = b) {
    for (b = a + 1; b < letters.length && wordOf(letters[b]) === wordOf(letters[a]); ) b++;
    const was = await measure(doc, out.slice(a, b), plan);
    for (const [k, j] of was.joints.entries())
      if (j.far) {
        const { link: _, ...last } = out[a + k].at(-1)!;
        out[a + k] = [...out[a + k].slice(0, -1), { ...last, trimAfter: true } as DesignObject];
      }
  }
  return out.flat();
}

/** The letters of a lettering, met where it is better. */
async function metLetters({ spec, objs, ctx, places, letters, now, nova }: Pick<Asked, "spec" | "objs" | "ctx" | "places" | "letters" | "now" | "nova">, doc: StitchDocument, plan: Planner, run: JoinRunner): Promise<DesignObject[]> {
  const shapes = new Map<string, JoinShape>();
  const row: JoinAsk[] = [];
  /** The font asks for a trim after the letter, whatever comes next. */
  const cutAfter: boolean[] = [];
  for (const [i, l] of letters.entries()) {
    const at = places.get(l.letter);
    const seen = now[i].filter((o) => o.visible !== false);
    const [a, b] = [seen[0] && endsOf(seen[0]), seen.length ? endsOf(seen[seen.length - 1]) : null];
    if (!at || !a || !b) return objs;
    const place = placeOf(at);
    const c = shapeOf(at.glyph);
    const manual = nova.manual?.[l.letter];
    // the font asks for a trim or a jump after it: its end is the font's
    const divide = !!c.shape && at.asFont && !(manual && manual.char === l.char) && (at.link === undefined || at.link === "join") && Math.abs(place[0] * place[3] - place[1] * place[2]) > 1e-9;
    if (divide) shapes.set(c.key, c.shape!);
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
  const glyphs = letters.map((l) => places.get(l.letter)!.glyph);
  const unread = glyphs.filter((g) => shapeOf(g).unread);
  if (unread.length) tellUnread(spec.font, Object.keys(unread[0].joins!).length, unread.map((g) => g.name));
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
  const [near, full] = await Promise.all(AIMS.map((less) => meeting({ spec, letters, now, places, nova, ctx, objs, shapes, later: new Set(), apart: new Set(), less }, row.map((l) => ({ ...l })), doc, plan, run)));
  if (near === full || JSON.stringify(near) === JSON.stringify(full)) return near;
  const [a, b] = [near, full].map((x) => lettersOf(x)!);
  // both in the order they are sewn, the words in the same one
  return (await betterWords(doc, a.map((l) => l.objs), b.map((l) => l.objs), a.map((l) => places.get(l.letter)!.word), plan)).flat();
}

/** The words that meet better, planned one way (AIMS). */
async function meeting(asked: Asked, row: JoinAsk[], doc: StitchDocument, plan: Planner, run: JoinRunner): Promise<DesignObject[]> {
  // a word left as it was for one of its letters: that letter as the font sews it, and the others meet all the same
  for (let again = 0; ; again++) {
    const { objs: done, keep, over, far } = await joinedWords(asked, row, doc, plan, run);
    if (!keep.size || again === ROUNDS) return done;
    for (const i of keep) {
      // sewn another way first, when there is one
      if (over.has(i) && !asked.later.has(i)) asked.later.add(i);
      else if (far.has(i) && !asked.apart.has(i)) asked.apart.add(i);
      else row[i].divide = false;
    }
  }
}

interface Asked {
  spec: TextSpec;
  /** As the layout gave them, and as they are sewn so far. */
  letters: PlacedLetter[];
  now: DesignObject[][];
  places: ReadonlyMap<number, LetterPlace>;
  nova: LetteringNova;
  ctx: TextPassContext;
  objs: DesignObject[];
  shapes: ReadonlyMap<string, JoinShape>;
  /** The letters whose cut columns have the row more on the piece sewn after (columns.ts, laterCovers). */
  later: Set<number>;
  /** The letters whose dot or accent has a trim before it, however near it is planned. */
  apart: Set<number>;
  /** How much less than the limit the passages are planned (AIMS). */
  less: number;
}

/** The words that meet better. `keep`: the letters for which a word was left as it was: a part without stitches, thread over
 *  the sewing longer than allowed (`over`), or a passage longer than the machine sews through (`far`). */
async function joinedWords({ spec, letters, now, places, nova, ctx, objs, shapes, later, apart, less }: Asked, row: JoinAsk[], doc: StitchDocument, plan: Planner, run: JoinRunner): Promise<{ objs: DesignObject[]; keep: Set<number>; over: Set<number>; far: Set<number> }> {
  const same = { objs, keep: new Set<number>(), over: new Set<number>(), far: new Set<number>() };
  if (!row.some((l) => l.divide)) return same;
  const limit = limitOf(doc);
  const { order, routes } = await run(row, shapes, limit - less);
  // from here on the letters as they are sewn: a word may start from its last
  const sewing = <T>(list: readonly T[]): T[] => order.map((i) => list[i]);
  const [mine, asks] = [sewing(letters), sewing(row)];
  const met = sideToSide(sewing(routes), asks, shapes);
  const found = mine.map((l, i) => {
    const route = met.routes[i];
    const steps = route && stepsOfRoute(route, shapeOf(places.get(l.letter)!.glyph).pieces, later.has(order[i]));
    const [a, b, c, d] = asks[i].place;
    return steps ? withDots(route, steps, Math.sqrt(Math.abs(a * d - b * c)), apart.has(order[i]) ? 0 : limit + TRY_DOT) : null;
  });
  if (!found.some(Boolean)) return same;
  const clean = mine.map((l): PlacedLetter => {
    const at = places.get(l.letter)!;
    const pieces = new Set(shapeOf(at.glyph).pieces.map((o) => o.id));
    return { ...l, objs: l.objs.filter((o) => pieces.has(at.ids.get(o.id) ?? "")) };
  });
  const ways = recipesOf(clean, nova, places, found.map((x) => x?.steps))?.map((x, i) => (found[i] ? x : null));
  if (!ways?.some(Boolean)) return same;
  const base = baseLetters(spec.group, objs);
  const straight = lettersOf(letteringPass(spec, mine.flatMap((l) => l.objs), ctx.before as DesignObject[] | undefined, ctx.doc as StitchDocument | undefined, places, ways).objs)!;
  // the choices by hand read the letters in the order of the text
  if (base) keepBase(spec.group, base);
  const ended = await turnedEnds(doc, straight.map((l) => l.objs), met.gates.map((g, i) => (ways[i] ? g : null)), plan);
  const sewn = straight.map((l, i) => ({ ...l, objs: ended[i] }));
  const bare = await lettersBare(doc, clean, sewn, ways.map(Boolean), plan);
  const keep = new Set([...bare].map((k) => order[k]));
  const left = new Set([...keep].map((i) => row[i].word));
  const [other, dots] = [[...now], row.map(() => 0)];
  order.forEach((i, k) => {
    if (!ways[k] || left.has(row[i].word)) return;
    other[i] = sewn[k].objs;
    dots[i] = found[k]!.dots;
  });
  const better = await betterWords(doc, now, other, row.map((l) => l.word), plan, order, dots);
  const taken = new Set(better);
  const { over, far } = same;
  await Promise.all(
    other.map(async (o, i) => {
      if (o === now[i]) return;
      // taken, but over the limit as the word was: once more, cut there (rev 2898)
      if (taken.has(o)) {
        if (!apart.has(i) && (await measure(doc, [o], plan)).far) far.add(i);
        return;
      }
      const [was, is] = await Promise.all([measure(doc, [now[i]], plan), measure(doc, [o], plan)]);
      if (is.pieces > was.pieces) over.add(i);
      if (is.far) far.add(i);
    }),
  );
  return { objs: better.flat(), keep: new Set([...keep, ...over, ...far]), over, far };
}
