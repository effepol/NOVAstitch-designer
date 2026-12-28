// Module r, rev 2544 and 2549: a running line drawn in a group (or added by hand to a lettering) is sewing, as one drawn
// outside a group. Before, the route left it where it was, breaking the columns' way there, and the measure counted it as
// thread in sight: with three columns and two lines, loose the travel cut went down, grouped «no improvement».
// - ld.1 grouped as loose: the same order, the same numbers; the line's millimetres are not in sight;
// - ld.2 a line over a column of its group stays sewn after it (and one under a column before it);
// - ld.3 a group inside a group as loose;
// - ld.4 a lettering with a line added by hand: the line is drawn, the links and the font's travel run still passages;
// - ld.6 (rev 2551) a letter made of lines: they enter the route, the letters' lines sewn on from the nearest end;
// - ld.7 a font's travel run that leaves its column a little (AGS Garamond's J) is a passage, a line mostly out drawn;
// - ld.12 the rows of a held filled lettering cover, but no way goes along them;
// - ld.13 a held filled lettering keeps its own length for a trim;
// - ld.14 a lettering with a line the machine stops after (an appliqué) stays as it is;
// - ld.15 the rows of a letter's grid end under its border, as a travel run does: drawn all the same (rev 2896: not a
//   stretch in sight to cut); the short run under the border is not;
// - ld.5 the links and the contour underlay of m's groups, and the passages, are no drawn lines.

import { check, done } from "../core/testkit";
import type { DesignObject, StitchDocument } from "../../types";
import { emptyDoc } from "../../store";
import { run, satin } from "../font-creator/fontkit";
import { letteringDoc } from "../font-creator/letteringFixture";
import { drawnLines, filledLetterings, lostLines, linksOf } from "./doc";
import { netSide } from "./maiPeggio";
import { optimizerEngine } from "./optimizerEngine";
import { measurePlan } from "./planMeasure";
import { optimizeDesignAWith, planWith, stradaAAnswer } from "./stradaAEngine";

const eng = optimizerEngine();
const docOf = (objects: DesignObject[], more: Partial<StitchDocument> = {}): StitchDocument =>
  ({ ...emptyDoc(), threads: [{ id: "t", name: "", color: "#000000", brand: "", code: "" }], objects: objects.map((o) => ({ ...o, thread: "t" })), ...more }) as StitchDocument;
const col = (id: string, x: number, y = 0) => satin(id, x, y, x + 20, y, 3);
const order = (r: ReturnType<typeof stradaAAnswer>) => r.doc.objects.map((o) => o.id).join(" ");
const five = () => [col("A", 0), run("L1", [[0, 40], [25, 40]]), col("B", 30), run("L2", [[30, 40], [55, 40]]), col("C", 60)];
const loose = stradaAAnswer(eng, { doc: docOf(five()) });
const same = (doc: StitchDocument, name: string) => {
  const r = stradaAAnswer(eng, { doc });
  check(
    loose.report.verdict.keep === "after" && order(r) === order(loose) && JSON.stringify([r.report.before, r.report.after]) === JSON.stringify([loose.report.before, loose.report.after]),
    `${name}: ${order(r)}, travel cut ${r.report.before.cutTravel?.toFixed(1)} -> ${r.report.after.cutTravel?.toFixed(1)}, in sight ${r.report.before.sight} -> ${r.report.after.sight} (loose ${order(loose)}, ${loose.report.after.cutTravel?.toFixed(1)})`,
  );
};
same(docOf(five().map((o) => ({ ...o, group: "g" }))), "ld.1 grouped");
same(docOf(five().map((o, i) => ({ ...o, group: i < 3 ? "in" : "out" })), { groupParents: { in: "out" } }), "ld.3 a group inside a group");

{
  // over: drawn after A, across it; under: drawn before C, across it
  const objs = [col("A", 0), run("over", [[10, -8], [10, 8]]), col("B", 30), run("under", [[70, -8], [70, 8]]), col("C", 60)];
  for (const group of [undefined, "g"]) {
    const ids = stradaAAnswer(eng, { doc: docOf(objs.map((o) => ({ ...o, group }))) }).doc.objects.map((o) => o.visitOf ?? o.id);
    check(ids.lastIndexOf("A") < ids.indexOf("over") && ids.lastIndexOf("under") < ids.indexOf("C"), `ld.2 ${group ? "grouped" : "loose"}: what lies over stays over (${ids.join(" ")})`);
  }
}

{
  const objs = letteringDoc("ciao", "w").doc.objects, box = Math.max(...objs.flatMap((o) => o.paths.flatMap((q) => q.nodes.map((n) => n.p[0]))));
  const doc = docOf([...objs, { ...run("hand", [[0, 30], [box, 30]]), group: "w" }]), drawn = drawnLines(doc);
  const runs = objs.filter((o) => o.stitch.type === "running").length;
  const sight = (d: StitchDocument, l = {}) => netSide(measurePlan(d.objects, planWith(eng, d), l)).sight ?? 0;
  const r = stradaAAnswer(eng, { doc });
  check([...drawn].join() === "hand" && runs > 0 && Math.abs(sight(doc, { drawn }) - sight(docOf(objs))) < 1e-6 && sight(doc) > sight(doc, { drawn }) + box - 1 && r.doc.objects.filter((o) => o.id === "hand").length === 1,
    `ld.4 a lettering with a line by hand: drawn ${[...drawn].join()}, ${runs} links still passages, in sight ${sight(doc, { drawn }).toFixed(2)} (the line ${box.toFixed(1)} mm)`);
  const T = [satin("ta", 12, 0, 12, 10, 1.6), run("tt", [[12.7, 10], [15, 9.8], [18, 9.4]]), run("own", [[12, 20], [18, 20]]), satin("tb", 18, 10, 12, 10, 1.6)].map((o) => ({ ...o, text: { letter: 3, glyph: "T", group: "w" } }) as unknown as DesignObject);
  // a travel run that leaves the column for less than half of its length, and a line that only starts in it
  const out = T.concat([run("tout", [[12, 0.5], [12, 6], [15, 6]]), run("tail", [[12, 4], [12, 6], [20, 6]])].map((o) => ({ ...o, text: T[0].text }) as unknown as DesignObject));
  check([...drawnLines(docOf(out))].join() === "own,tail", `ld.7 a font's travel run that leaves the column a little is still a passage, a line mostly out of it drawn (${[...drawnLines(docOf(out))].join()})`);
  check([...drawnLines(docOf(T))].join() === "own", `ld.4 a letter: its own line drawn, the font's travel run not (${[...drawnLines(docOf(T))].join()})`);
}

{
  const objs = [col("A", 0), run("k1", [[20, 0], [30, 0]]), col("B", 30), run("mine", [[0, 40], [25, 40]]), run("B-rp1", [[50, 0], [60, 0]]), { ...run("u", [[0, 1], [50, 1]]), name: "Contour underlay" }].map((o) => ({ ...o, group: "g" }));
  const doc = docOf(objs, { nova: { splitGroups: [{ id: "g", source: col("A", 0), pieceIds: ["A", "B"], linkIds: ["k1"] }] } as unknown as StitchDocument["nova"] });
  check([...drawnLines(doc)].join() === "mine" && linksOf(doc).links.has("k1"), `ld.5 a group of the tool: drawn ${[...drawnLines(doc)].join()}`);
}
{
  // two lines a letter, the second far from the first and near the next letter's: as the font draws them, a trim each
  const lines = [0, 1].flatMap((n) => [run(`a${n}`, [[n * 30, 0], [n * 30, 20]]), run(`b${n}`, [[n * 30 + 1, 40], [n * 30 + 1, 21]])].map((o) => ({ ...o, text: { letter: n + 1, glyph: "x", group: "w" } }) as unknown as DesignObject));
  const r = stradaAAnswer(eng, { doc: docOf(lines) }), { before, after } = r.report, ids = r.doc.objects.map((o) => o.visitOf ?? o.id);
  check(r.report.verdict.keep === "after" && after.trims < before.trims && after.sight < 3 && lines.every((o) => ids.filter((id) => id === o.id).length === 1), `ld.6 a lettering of lines: trims ${before.trims} -> ${after.trims}, in sight ${before.sight.toFixed(2)} -> ${after.sight.toFixed(2)} (${ids.join(" ")})`);
}
{
  // a letter with a filling: its lines have every node under the border's columns, and most of the thread between them
  const zig = Array.from({ length: 41 }, (_, i): [number, number] => [(i >> 1) % 2 ? 20 : 0, 1 + (i * 18) / 40 - (i % 2 ? 0.45 : 0)]);
  const lettered = (o: DesignObject) => ({ ...o, text: { letter: 1, glyph: "I", group: "w" } }) as unknown as DesignObject;
  const letter = [run("fill", zig), satin("left", 0, 0, 0, 20, 2), satin("right", 20, 0, 20, 20, 2)].map(lettered), doc = docOf(letter);
  const thread = (d: StitchDocument) => d.objects.filter((o) => o.stitch.type === "running").reduce((m, o) => m + o.paths.reduce((t, q) => t + q.nodes.reduce((u, n, i) => (i ? u + Math.hypot(n.p[0] - q.nodes[i - 1].p[0], n.p[1] - q.nodes[i - 1].p[1]) : u), 0), 0), 0);
  const r = stradaAAnswer(eng, { doc }), kept = r.report.verdict.keep === "before" ? doc : r.doc;
  check(thread(kept) >= thread(doc) - 3, `ld.8 a letter's filling is never taken away: ${thread(doc).toFixed(0)} mm drawn, ${thread(kept).toFixed(0)} after (${r.report.verdict.keep})`);
  check(lostLines(letter, letter.slice(1)).map((o) => o.id).join() === "fill" && !lostLines(letter, letter).length && !lostLines(letter, [{ ...letter[0], id: "fill-v1" }, ...letter.slice(1)]).length, `ld.8 the net tells a filling that went from one that is there`);
  const rows = Array.from({ length: 12 }, (_, i) => lettered(run(`row${i}`, [[0, 1 + i * 1.5], [20, 1 + i * 1.5]])));
  check(lostLines([...rows, ...letter.slice(1)], letter.slice(1)).length === 1, "ld.8 a filling drawn as a line for every row is a filling, told once for its letter");
  check(!lostLines([lettered(run("across", [[0, 2], [20, 10], [0, 17]])), ...letter.slice(1)], letter.slice(1)).length, "ld.8 a travel run in sight, from one column to another, may go");
  // next to other pieces: the lettering stays as it is, the others are sewn better all the same
  const mixed = docOf([...letter, col("p", 0, 40), col("r", 40, 40), col("q", 20, 40)]), m = stradaAAnswer(eng, { doc: mixed }), md = m.report.verdict.keep === "before" ? mixed : m.doc;
  const trims = (d: StitchDocument) => netSide(measurePlan(d.objects, planWith(eng, d), {})).trims;
  check(thread(md) >= thread(doc) - 3 && trims(md) < trims(mixed), `ld.8 a lettering with a filling and other pieces: ${thread(md).toFixed(0)} mm of filling, trims ${trims(mixed)} -> ${trims(md)} (${m.report.verdict.keep} ${m.report.verdict.reds.join("; ")})`);
  // written by its font's recipe, and alone: held from the start, no column of it is asked to the engine for a route
  let asked = 0;
  const counting = new Proxy(eng, { get: (e, k) => { const f = Reflect.get(e, k); return k === "plan" || typeof f !== "function" ? f : (...a: unknown[]) => (asked++, f.apply(e, a)); } });
  const recipe = docOf(letter.map((o, piece) => ({ ...o, nova: { letterPiece: { piece } } }) as unknown as DesignObject)), alone = stradaAAnswer(counting, { doc: recipe });
  check(filledLetterings(recipe).has("w") && alone.report.verdict.keep === "before" && asked === 0, `ld.11 a lettering with a filled letter, alone: stays, nothing looked for (${asked} questions to the engine)`);
  // its own «Trim over» (module 0) is not laid to rest either, alone and next to other pieces
  const own = (o: DesignObject[], trimOver: number) => o.map((x) => ({ ...x, text: { ...x.text, nova: { ...x.text!.nova, trimOver } } }) as unknown as DesignObject);
  const mine = own(letter, 1), other = own(letteringDoc("ciao", "v").doc.objects, 2).map((o) => ({ ...o, paths: o.paths.map((q) => ({ ...q, nodes: q.nodes.map((n) => ({ ...n, p: [n.p[0], n.p[1] + 60] })) })) }) as unknown as DesignObject);
  const novas = (d: StitchDocument, g: string) => [...new Set(d.objects.filter((o) => o.text?.group === g).map((o) => JSON.stringify([o.text!.nova?.trimOver, !!o.text!.nova?.trimOverRests])))].join();
  const single = docOf(mine), one = stradaAAnswer(eng, { doc: single }), two = stradaAAnswer(eng, { doc: docOf([...mine, ...other]) });
  check(one.report.verdict.keep === "before" && novas(one.doc, "w") === "[1,false]", `ld.13 a held filled lettering with its own length for a trim, alone: nothing better (${one.report.verdict.keep}, ${novas(one.doc, "w")})`);
  check(novas(two.doc, "w") === "[1,false]" && novas(two.doc, "v") === "[2,true]", `ld.13 next to another with its own: the filled one keeps it, the other lays it to rest (${novas(two.doc, "w")} ${novas(two.doc, "v")})`);
  // an appliqué letter: the placement and tack-down lines under its border, a stop after each
  const patch = [run("place", [[0, 0], [0, 20]]), run("tack", [[0.2, 0], [0.2, 20]])].map((o) => ({ ...o, stopAfter: true })).concat([satin("b", 0, 0, 0, 20, 3)] as never[]).map(lettered);
  for (const more of [[], [col("p", 0, 40), col("r", 40, 40), col("q", 20, 40)]]) {
    const d = docOf([...patch, ...more]), a = stradaAAnswer(eng, { doc: d }), out = a.report.verdict.keep === "before" ? d : a.doc;
    const got = out.objects.filter((o) => o.text).map((o) => `${o.id}${o.stopAfter ? "!" : ""}`).join(" ");
    check(got === "place! tack! b" && planWith(eng, out).stats.stops === 2, `ld.14 a letter with lines the machine stops after, ${more.length ? "next to other pieces" : "alone"}: as drawn (${got}, ${planWith(eng, out).stats.stops} stops)`);
  }
  check(!filledLetterings(docOf(letteringDoc("ciao", "w").doc.objects)).size, "ld.11 a lettering without fillings is not held");
  // a small filling in a tall letter: too little for isFilled, the route takes it for travel runs, and here the net starts
  const small = [run("patch", Array.from({ length: 12 }, (_, i): [number, number] => [(i >> 1) % 2 ? 8 : 0, 20 + (i >> 1) * 1.5])), satin("tall", 0, 0, 0, 80, 2), satin("other", 8, 0, 8, 80, 2)].map(lettered), tall = docOf([...small, col("p", 0, 100), col("r", 40, 100), col("q", 20, 100)]);
  const netted = stradaAAnswer(eng, { doc: tall }), left = netted.report.verdict.keep === "before" ? tall : netted.doc;
  check(!filledLetterings(tall).size && thread(left) >= thread(tall) - 3 && trims(left) < trims(tall), `ld.8 a small filling, not told by isFilled: kept by the net, ${thread(tall).toFixed(0)} mm and ${thread(left).toFixed(0)}, trims ${trims(tall)} -> ${trims(left)}`);
  // sewn before it, two columns that end near its rows: a held filled lettering covers, but its rows are no ways (as many
  // as the pairs of places near a row, each metres long: a real design did not end). The same rows as drawn lines are
  const before = [satin("m", -20, 5, 0, 5, 2), satin("n", 20, 12, 40, 12, 2)], held = letter.map((o) => ({ ...o, locked: true }));
  const ways = (o: DesignObject[]) => optimizeDesignAWith(eng, docOf([...before, ...o]), {}).threads.reduce((n, t) => n + (t.timing.alongLines ?? 0), 0);
  const drawnWays = ways(held.map(({ text: _, ...o }) => o as DesignObject));
  check(drawnWays > 0 && ways(held) === 0, `ld.12 no ways along the rows of a held filled lettering (${ways(held)}; as drawn lines ${drawnWays})`);
  const travel = lettered(run("travel", [[0, 2], [0, 15]]));
  const shut = docOf([...[travel, ...letter.slice(1)].map((o) => ({ ...o, locked: true })), col("p", 0, 40), col("r", 40, 40), col("q", 20, 40)]);
  check(stradaAAnswer(eng, { doc: shut }).doc.objects.some((o) => o.id === "travel"), "ld.9 a locked lettering keeps its font's travel runs");
  check(!lostLines([travel, ...letter], letter).length, "ld.8 a font's travel run may go");
}
{
  // board B151: a locked lettering is sewn as it was written, stitch by stitch, also where Optimise sews the rest better.
  // One of its objects is a font's travel run: it stays too
  const word = letteringDoc("ciao", "w").doc.objects.map((o) => ({ ...o, locked: true }));
  word.splice(2, 0, { ...run("w-1t", [[0, 2], [0, 9]]), text: word[0].text, locked: true } as (typeof word)[number]);
  const ids = new Set(word.map((o) => o.id)), spare = [col("p", 0, 40), col("r", 40, 40), col("q", 20, 40)];
  const stitches = (d: StitchDocument) => {
    const p = planWith(eng, d), out: string[] = [];
    for (let i = 0; i < p.objects.length; i++) if (!(p.flags[i] & 31) && ids.has(d.objects[p.objects[i]]?.id)) out.push(`${d.objects[p.objects[i]].id} ${p.coords[2 * i]} ${p.coords[2 * i + 1]}`);
    return out;
  };
  for (const [name, more] of [["alone", []], ["next to other pieces", spare], ["with its connections not locked", spare]] as const) {
    const doc = docOf([...(name.startsWith("with") ? word.map((o) => (/-ltr\d+$/.test(o.id) ? { ...o, locked: false } : o)) : word), ...more]), r = stradaAAnswer(eng, { doc }), was = stitches(doc), now = stitches(r.report.verdict.keep === "before" ? doc : r.doc);
    check(was.length > 100 && was.join() === now.join() && (!more.length || r.report.verdict.keep === "after"), `ld.10 a locked lettering ${name}: the same stitches, ${was.length} and ${now.length} (${r.report.verdict.keep})`);
  }
}
{
  const lettered = (o: DesignObject) => ({ ...o, text: { letter: 1, glyph: "O", group: "w" } }) as unknown as DesignObject;
  const rows = Array.from({ length: 9 }, (_, i) => run(`row${i}`, [[0, 4 + 4 * i], [40, 4 + 4 * i]]));
  const frame = [satin("left", 0, 0, 0, 40, 3), satin("top", 0, 40, 40, 40, 3), satin("right", 40, 40, 40, 0, 3), satin("bottom", 40, 0, 0, 0, 3)];
  const drawn = drawnLines(docOf([...rows, run("under", [[0, 10], [0, 30]]), ...frame].map(lettered)));
  check(rows.every((o) => drawn.has(o.id)) && !drawn.has("under"), `ld.15 a letter's grid: ${[...drawn].filter((id) => id.startsWith("row")).length} rows of 9 drawn, the run under the border not`);
}
done("lineeDisegnate");
