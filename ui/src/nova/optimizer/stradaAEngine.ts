// Module r: strada A with the engine at hand (sync calls), as the bench runs it: the engine's centre of each column
// (satinCentre) and the engine's plan of each candidate (planOf, measured with b's metro). Used by r's worker in the
// program (stradaA.worker.ts) and by Node (tests, the bench script): the same function, the same result.

import { heldByOptimize } from "../core/noOptimize";
import { columnsWhole } from "./colonneDivise";
import { asSaved } from "./comeSalvato";
import type { DesignObject, PlanData, StitchDocument, Vec2 } from "../../types";
import type { EngineCentre } from "./postman";
import { optimizeDesignA, PROGRESS_SPAN, type DesignA, type ObjectTrims, type StradaAParams, type VisitStarts } from "./stradaA";
import { buried, buriedByColour, measurePlan, unsewn } from "./planMeasure";
import { netSide, neverWorse, wholeSide, type NetSide, type NetVerdict } from "./maiPeggio";
import { limitOf } from "../core/trattoScoperto";
import { cutPieces, cutStretches, drawnByHand, type Sewn } from "./tratti";
import { contradiction, inOrder } from "./vincoli";
import { countedOdd } from "./contaColonne";
import { drawnLines, filledLetterings, lostLines, noLetterPiece, overMaxOf } from "./doc";
import { lettersToTry, withAuthorLetter, withAuthorLetters, withoutFontEnds, type AuthorLetters } from "./lettereAutore";
import { enteredNear } from "./entrate";
import { sidesTurned } from "./versoBordo";
import { withoutEmptyPassages } from "./passaggiVuoti";
import { withRecordA } from "./deoptimize";
import { atRest } from "../core/trimOver";
import { techReportOf } from "./techReportOf";
import { groupsAsOne, withGroupsDrawn } from "./gruppoIntero";
import { fromRecipe, withGroupRecords } from "./ricetta";
import { withoutRecipe } from "../font-creator/recipe/without";

/** The engine's calls strada A needs (wasm StitchEngine). */
export interface StradaAEngine {
  plan(docJson: string): unknown;
  satinCentre?(docJson: string, id: string): unknown;
  /** Rev 2326 point c (module 0): where a visit begins and ends, as it is and turned. */
  visitStarts?(docJson: string, id: string, exit?: number[], entry?: number[]): unknown;
  /** Rev 2469 (module 0): the needle points between the ends of straight ways, as the plan sews them. */
  joinPoints?(docJson: string, ways: Float64Array): string;
  /** Rev 2443 (module 0): an object's ends and the trims inside it, for the thread arriving at `entry`. */
  objectTrims?(docJson: string, id: string, entry?: number[]): string;
}

/** The engine's visitStarts as the judge reads it (points [x, y]); absent from an older engine: undefined. */
export function visitStartsWith(eng: StradaAEngine): ((docJson: string, id: string, exit?: Vec2, entry?: Vec2) => VisitStarts | null) | undefined {
  if (typeof eng.visitStarts !== "function") return undefined;
  return (docJson, id, exit, entry) => {
    const r = eng.visitStarts!(docJson, id, exit, entry);
    const v = (typeof r === "string" ? JSON.parse(r) : r) as VisitStarts | null;
    return v ?? null;
  };
}

/** The engine's plan of a design, as the app's worker reads it. */
export function planWith(eng: StradaAEngine, doc: StitchDocument): PlanData {
  const r = eng.plan(JSON.stringify(doc)) as { coords: Float32Array; flags: Uint8Array; objects: Uint32Array; meta: string };
  const meta = JSON.parse(r.meta);
  return { coords: r.coords, flags: r.flags, objects: r.objects, threads: meta.threads, stats: meta.stats, basting: meta.basting ?? null, links: meta.links ?? [] };
}

/** The engine's calls as optimizeDesignA takes them, all of them (board B67): the columns' centres, where a visit begins
 *  and ends, the plan. */
export const engineCalls = (eng: StradaAEngine) => ({
  centreOf: typeof eng.satinCentre === "function"
    ? (docJson: string, id: string) => {
        const r = eng.satinCentre!(docJson, id);
        return r == null ? null : ((typeof r === "string" ? JSON.parse(r) : r) as EngineCentre);
      }
    : undefined,
  visitStartsOf: visitStartsWith(eng),
  joinPointsOf: typeof eng.joinPoints === "function" ? (docJson: string, ways: number[]) => JSON.parse(eng.joinPoints!(docJson, new Float64Array(ways))) as Vec2[][] : undefined,
  objectTrimsOf: typeof eng.objectTrims === "function" ? (docJson: string, id: string, entry?: Vec2) => JSON.parse(eng.objectTrims!(docJson, id, entry)) as ObjectTrims | null : undefined,
  planOf: (d: StitchDocument): PlanData => planWith(eng, d),
});

/** «Ottimizza disegno» on strada A with the engine: rows of the engine and up to 12 candidates checked on the real plan. */
export function optimizeDesignAWith(eng: StradaAEngine, doc: StitchDocument, p: StradaAParams = {}, endOf?: (doc: StitchDocument) => { side: NetSide; reds: string[] }): DesignA {
  return optimizeDesignA(doc, { ...p, ...engineCalls(eng), endOf });
}

/** The objects without what a font's recipe wrote on them (nova.letterPiece): sewn again by the route, it no longer holds
 *  (a letter that could not be told goes in with it; the route's visits and passages are copies of its pieces). */
export const withoutLetterPieces = (doc: StitchDocument): StitchDocument =>
  doc.objects.some((o) => o.nova?.letterPiece) ? { ...doc, objects: doc.objects.map(noLetterPiece) } : doc;

/** A letter's piece the user holds (locked, «Non ottimizzare») goes in without its recipe's mark: the letter is not made again
 *  from the font's, it stays as it is sewn. */
const heldPiece = (o: DesignObject): boolean => heldByOptimize(o) && !!o.nova?.letterPiece;
const withStays = (doc: StitchDocument): StitchDocument => (doc.objects.some(heldPiece) ? { ...doc, objects: doc.objects.map((o) => (heldPiece(o) ? noLetterPiece(o) : o)) } : doc);
/** The letterings held as they are: locked for the route, without the font's mark (withoutRecipe leaves them alone). */
const heldAs = (doc: StitchDocument, held: ReadonlySet<string>): StitchDocument =>
  held.size ? { ...doc, objects: doc.objects.map((o) => (held.has(o.text?.group ?? "") ? { ...noLetterPiece(o), locked: true } : o)) } : doc;

/** What r's worker answers to { doc, params }: strada A's design and the report, with before and after on the engine's
 *  plan measured with b's metro, and the verdict of «mai peggio di oggi» (rev 1970, maiPeggio.ts): `keep` says which
 *  design stays; `doc` is strada A's design with its record. The same in the worker and in Node. */
export function stradaAAnswer(eng: StradaAEngine, data: { doc: StitchDocument; params?: StradaAParams; authors?: AuthorLetters }): ReturnType<typeof answer> {
  // Rev 2553 (module 0): the letterings' own length for a trim does not count here, the locked ones aside: everything is
  // worked out with the design's rules, and the design given back says so (core/trimOver.ts). So it changes even when no
  // route is better: the numbers before are those of the design as it was
  // (a lettering with a filled letter stays as it is, its own length too)
  const doc = atRest(data.doc, filledLetterings(data.doc));
  if (doc === data.doc) return answer(eng, data);
  const a = answer(eng, { ...data, doc }), was = answerSide(eng, data);
  const kept = a.report.verdict.keep !== "after";
  const out = kept ? doc : a.doc, after = kept ? a.report.before : a.report.after;
  return { ...a, doc: withRecordA(data.doc, out), report: { ...a.report, before: was, after, verdict: kept ? { keep: "after", reds: [] } : a.report.verdict } };
}

/** The design as it is, on the engine's plan with b's metro. */
function answerSide(eng: StradaAEngine, data: { doc: StitchDocument; params?: StradaAParams }): NetSide {
  const limits = { overMax: data.params?.over ?? overMaxOf(data.doc), sewThrough: data.params?.sewThrough ?? limitOf(data.doc), drawn: drawnLines(data.doc) };
  return netSide(measurePlan(data.doc.objects, planWith(eng, data.doc), limits));
}

function answer(eng: StradaAEngine, data: { doc: StitchDocument; params?: StradaAParams; authors?: AuthorLetters }) {
  const t0 = Date.now();
  const pb = planWith(eng, data.doc);
  // the net judges with the design's own limit (thresholds.overMax), the one the route was made with (rev 1987, 1989)
  const limits = { overMax: data.params?.over ?? overMaxOf(data.doc), sewThrough: data.params?.sewThrough ?? limitOf(data.doc), drawn: drawnLines(data.doc) };
  const measuredWhole = (d: StitchDocument, plan: PlanData) => measurePlan(d.objects, plan, limits);
  // the stretches over the limit are asked one by one: only those the user drew stay (boards B244, B250)
  const mb = measuredWhole(data.doc, pb), drawnLong = drawnByHand({ doc: data.doc, plan: pb, m: mb }), before = wholeSide(mb, drawnLong);
  const measured = (d: StitchDocument, plan: PlanData) => wholeSide(measuredWhole(d, plan), drawnLong);
  const sew = (doc: StitchDocument): Sewn => { const plan = planWith(eng, doc); return { doc, plan, m: measuredWhole(doc, plan) }; };
  let routeMs = 0;
  const made: NonNullable<StradaAParams["made"]> = new Map(), scored: NonNullable<StradaAParams["scored"]> = new Map();
  /** A letter's filling taken for its font's travel runs, against the design in front of the user: the letters made again
   *  from their font may have lost it before the route starts. And a column with a stretch sewn twice, or missing (rev
   *  2809). Asked of every candidate. */
  const gone = (d: StitchDocument, plan: PlanData): string[] => [
    ...lostLines(data.doc.objects, d.objects).map((o) => o.name ?? o.id),
    ...countedOdd({ objects: data.doc.objects, plan: pb }, { objects: d.objects, plan }).map((x) => x.name),
  ];
  // no worse than the other for the net, thread in sight aside, and nothing lost
  const fine = (a: Sewn, b: Sewn) => { const [x, y] = [netSide(a.m), netSide(b.m)]; return x.pieces <= y.pieces && (x.fillPieces ?? 0) <= (y.fillPieces ?? 0) && x.trims <= y.trims && x.jumps <= y.jumps && !gone(a.doc, a.plan).length; };
  // board B216: the letters of a route entered from their near side, before what is still over the limit is cut
  const nearSides = (x: Sewn): Sewn => (x.doc.objects.some((o) => o.text) ? enteredNear(x, { sew, limit: limits.sewThrough, fine }) : x);
  // board B265: and before that, no column left or begun across the rows just sewn, where its other side avoids it
  const settled = (x: Sewn): Sewn => nearSides(sidesTurned(x, limits.overMax, sew, (a, b) => a.m.longStretches.length <= b.m.longStretches.length && fine(a, b)));
  /** The route on the design, with these letterings held as they are, and the design it started from. `second`: from the
   *  letters as their font's author made them (board B227); no such letter, from the letterings as their recipe wrote them. */
  const solve = (held: ReadonlySet<string>, params: StradaAParams, second = false) => {
    // rev 3038 (gruppoIntero.ts): a «Dividi e dirigi» group goes in as one piece
    // Rev 2523 (board B104, with module q): letters sewn by their font's recipe go in as the font alone sews them.
    // No recipe: the same doc, nothing changes
    const given = withStays(heldAs(data.doc, held)), plain = withoutRecipe(given);
    const letters = second ? (withAuthorLetters(given, plain, data.authors) ?? given) : plain, clean = letters !== given;
    // (the groups first: their passes are not a letter's stretches; one that is not a piece alone, of more threads, is its columns)
    const { doc: one, wholes } = groupsAsOne(letters, eng), { doc: drawn, still } = columnsWhole(fromRecipe(one));
    // the user's order rules (nova.order, rev 1904; board B81): two against each other, strada A does not start; an order
    // drawn against a rule is put right first
    const no = contradiction(drawn.objects.filter((o) => o.visible !== false));
    if (no) throw new Error(no.message);
    const kept = inOrder(drawn.objects), moved = kept !== drawn.objects;
    const route = moved ? { ...drawn, objects: kept } : drawn, src = withGroupsDrawn(route, wholes);
    // a held lettering comes out as it was, its recipe's marks too
    const asWas = (o: DesignObject) => held.has(o.text?.group ?? "") || still.has(o.id) || heldPiece(o);
    const was = data.doc.objects.some(asWas) ? new Map(data.doc.objects.filter(asWas).map((o) => [o.id, o])) : null;
    const back = (d: StitchDocument): StitchDocument => (was ? { ...d, objects: d.objects.map((o) => was.get(o.id) ?? o) } : d);
    const ps = src === data.doc ? pb : planWith(eng, src);
    /** The last steps of a route: its design as it comes out, its numbers and what it lost. */
    const ended = (route: StitchDocument) => {
      // every group's record names its objects in the result (pieceIds, linkIds): found by m's tools, kept on saving
      const way = settled(sew(back(withoutLetterPieces(withGroupRecords(route))))), cut = cutPieces(cutStretches(way, drawnLong, sew), limits.overMax, sew);
      const doc = cut === way ? way.doc : withGroupRecords(cut.doc), pa = cut.plan;
      // a group's pieces are checked where they are made (gruppoIntero.ts): here, that the group is in the design
      const apart = new Map([...(wholes?.by.values() ?? [])].flatMap((w) => (doc.objects.some((o) => o.group === w.own[0].group) ? w.own.map((o) => [o.id, w] as const) : [])));
      const lost = unsewn({ objects: src.objects, plan: ps }, { objects: doc.objects, plan: pa }, undefined, limits.drawn).filter((x) => !apart.has(x.id));
      // Contract rev 2186: a column buried under a fill of its thread drawn before it and sewn after it is a red too.
      const under = buried(src.objects, { objects: doc.objects, plan: pa });
      // board B82: and an object sewn under another colour that was drawn under it
      const other = buriedByColour(src.objects, { objects: doc.objects, plan: pa });
      const reds = [...lost.filter((x) => x.missing).map((x) => x.name), ...gone(doc, pa), ...[...under, ...other].filter((x) => x.red).map((x) => `${x.name} (sepolta)`)];
      return { doc, pa, side: wholeSide(cut.m, drawnLong), lost, reds };
    };
    const t = Date.now(), a0 = optimizeDesignAWith(eng, withoutFontEnds(route, data.authors), { ...params, made, scored, ...(wholes ? { wholes } : {}) }, ended);
    routeMs += Date.now() - t;
    const { doc, pa, side, lost, reds } = ended(a0.doc);
    return { letters, clean, moved, src, ps, a: { ...a0, doc }, pa, routed: side, lost, reds };
  };
  // module 0's proposal (#623): a lettering with a filled letter is held from the start, not looked for: its filling is
  // thousands of lines, a search of minutes for next to nothing. The rest of the design goes on as always
  const filled = filledLetterings(data.doc);
  const all = solve(filled, data.params ?? {});
  const { clean, moved } = all;
  // where the net starts from: the design as drawn; when that breaks an order rule, the same design in the order the rules
  // ask, applied when the route is no better (never the order drawn); and when it has a stretch over the limit, cut there
  let from = data.doc, planFrom = pb, fair = before;
  if (moved || before.tooLong) {
    const inRule = cutStretches(!moved ? { doc: data.doc, plan: pb, m: mb } : sew(clean ? { ...data.doc, objects: inOrder(data.doc.objects) } : all.src), drawnLong, sew);
    (from = inRule.doc), (planFrom = inRule.plan), (fair = wholeSide(inRule.m, drawnLong));
  }
  type Best = { kind: "from" | "letters" | "route"; doc: StitchDocument; plan: PlanData; side: NetSide; run: typeof all };
  let best: Best = { kind: "from", doc: from, plan: planFrom, side: fair, run: all };
  const better = (side: NetSide, reds: string[] = []) => neverWorse(best.side, side, reds).keep === "after";
  const routeOf = (run: typeof all): Best => ({ kind: "route", doc: run.a.doc, plan: run.pa, side: run.routed, run });
  if (clean) {
    // Rev 2556 (board B119): the lettering in front of the user is always among the candidates, with the one made again
    // from the font's letters: the best whole design wins, one choice a lettering. So the design never gets worse
    const doc = moved ? all.src : all.letters, plan = moved ? all.ps : planWith(eng, doc), side = measured(doc, plan);
    if (better(side, gone(doc, plan))) best = { kind: "letters", doc, plan, side, run: all };
  }
  if (better(all.routed, all.reds)) best = routeOf(all);
  const quiet = { ...data.params, onProgress: undefined };
  // the letterings the route would empty of their filling stay as they are, and the rest of the design is sewn better
  const full = new Set([...filled, ...lostLines(data.doc.objects, all.a.doc.objects).flatMap((o) => (o.text?.group ? [o.text.group] : []))]);
  // (with nothing else in the design there is nothing left to the route)
  const others = !full.size || data.doc.objects.some((o) => o.visible !== false && !full.has(o.text?.group ?? ""));
  if (full.size > filled.size && others) {
    const rest = solve(full, quiet);
    if (better(rest.routed, rest.reds)) best = routeOf(rest);
  }
  if (clean) {
    // board B227: and the route from the letters as their font's author made them; the font can't give any, from the lettering
    // in front of the user, all its pieces free (rev 2565, board B122)
    const other = others ? solve(full, quiet, true) : undefined;
    const second = !!other && better(other.routed, other.reds);
    if (other && second) best = routeOf(other);
    const held = new Set(full);
    for (const g of new Set(data.doc.objects.flatMap((o) => (o.nova?.letterPiece && o.text?.group ? [o.text.group] : [])))) {
      if (held.has(g)) continue;
      const more = new Set([...held, g]);
      // nothing left to the route: the design as drawn, already there
      if (data.doc.objects.every((o) => o.visible === false || more.has(o.text?.group ?? ""))) continue;
      const one = solve(more, quiet, second);
      if (!better(one.routed, one.reds)) continue;
      best = routeOf(one);
      held.add(g);
    }
  }
  // rev 2597: letter by letter, in sewing order, the letter as its font's author made it, on the best design so far; with
  // the passages of the route that led to it and without. The best whole design wins, with no trim more
  const withAuthors = (start: Best): Best => {
    let top = start;
    for (const one of lettersToTry(start.doc, data.authors)) {
      if (filled.has(one.group)) continue;
      for (const alone of [false, true]) {
        const doc = withAuthorLetter(top.doc, { ...one, objs: asSaved(one.objs) }, alone), run = top.run;
        if (inOrder(doc.objects) !== doc.objects) continue;
        const plan = planWith(eng, doc), side = measured(doc, plan), sewn = { objects: doc.objects, plan };
        // rev 2601: never one trim more for it (the net alone would give trims for less thread over the sewing)
        if (side.trims > top.side.trims && !top.side.tooLong) continue;
        const reds = [
          ...unsewn({ objects: run.src.objects, plan: run.ps }, sewn, undefined, limits.drawn).filter((x) => x.missing),
          ...[...buried(run.src.objects, sewn), ...buriedByColour(run.src.objects, sewn)].filter((x) => x.red),
        ].map((x) => x.name).concat(gone(doc, plan));
        if (neverWorse(top.side, side, reds).keep === "after") top = { kind: "route", doc, plan, side, run };
      }
    }
    return top;
  };
  // the route that lost to the lettering as it is, too: one letter can be all that made it lose
  const beaten = best.kind === "route" ? undefined : routeOf(all);
  best = withAuthors(best);
  const again = beaten && withAuthors(beaten);
  if (again && again !== beaten && better(again.side)) best = again;
  // board B216: letters put in after the route are entered from their near side too
  if (best.kind === "route" && best.run.a.doc !== best.doc) {
    const was: Sewn = { doc: best.doc, plan: best.plan, m: measuredWhole(best.doc, best.plan) }, near = settled(was);
    if (near !== was) best = { ...best, doc: near.doc, plan: near.plan, side: wholeSide(near.m, drawnLong) };
  }
  const stays = best.kind === "from" && from === data.doc;
  const letters = clean && (best.kind === "letters" || (best.kind === "route" && best.run.clean)) ? { letters: true as const } : {};
  const by = best.kind === "route" ? neverWorse(fair, best.side).by : before.tooLong && !best.side.tooLong ? ("tooLong" as const) : undefined;
  const verdict: NetVerdict = stays ? neverWorse(before, all.routed, all.reds) : { keep: "after", ...(moved ? { order: true as const } : {}), ...letters, ...(by ? { by } : {}), reds: [] };
  // as drawn stays: the route's design and numbers are given all the same, with the verdict
  const shown = stays ? routeOf(all) : best;
  // board B189: no piece of 0.00 mm in the design, where taking it out moves no point
  const sewnDoc = shown.doc, slim = withoutEmptyPassages(sewnDoc.objects, shown.plan, (objects) => planWith(eng, { ...sewnDoc, objects }));
  const lean = slim.objects === sewnDoc.objects ? sewnDoc : { ...sewnDoc, objects: slim.objects };
  const after = shown.side, out = shown.kind === "route" && lean === sewnDoc ? lean : withGroupRecords(lean), { a, lost } = shown.run;
  const netMs = Date.now() - t0 - routeMs;
  // rev 2209 (with module 0): the last progress of strada A, always, at the end of «check» (0 signals «apply»)
  data.params?.onProgress?.({ phase: "check", done: 1, total: PROGRESS_SPAN.check[1] });
  // the technical report (rev 2018–2019): only what is measured above, in every case
  const tech = techReportOf({ doc: data.doc, params: data.params ?? {}, a: { ...a, doc: out }, planBefore: pb, planAfter: slim.plan, before, after, verdict, unsewn: lost, overMax: limits.overMax, netMs });
  return {
    ok: true as const,
    // with strada A's record and the design before (rev 2031), for «De-ottimizza»; the objects as strada A made them
    doc: withRecordA(data.doc, out),
    report: {
      before, after, verdict, overMax: limits.overMax, fillMax: limits.sewThrough, netMs, ms: a.ms, engineCalls: a.engineCalls + 2, corners: a.corners, outside: a.outside,
      threads: a.threads.map((t) => ({ thread: t.thread, tot: t.tot, timing: t.timing })),
      tech,
    },
  };
}
