// Module k (Font Creator): the lettering «a rami», the letter's sewing (lettering.ts; plan approved by
// the human decision-maker 06/12 01:21, with the Architect's three points).
// k.41 a letter already sewn in one go from the font's S to the font's E keeps the font's order
// k.42 a letter of satin columns not in one go: sewn as a group of module m, one S, one E, no jump,
//      the links hidden (running stitches inside the satins), the thread never cut inside the letter
// k.43 the rule for S/E: «font» (the Font Creator's), «near» (module m's autoEnds), «far»
// k.44 a tatami letter: only the order of its objects and S/E change
// k.45 a start or end moved by hand: a place on the letter (column and how far along), it follows the
//      letter (moved, scaled); only the end moved is kept, the other follows the rule; double click:
//      only that end back; none left, the letter's entry goes (Architect, 06/12); letters numbered from 1
// k.46 the text changed: each letter still there keeps its choice even if its number changes («ciao»,
//      S by hand on the c, then «Bciao»: still on the c); deleted or replaced, it is lost
// k.47 between letters: trim, jump or joining stitch on each letter's last object, not after the last
// k.48 time: 50 satin letters sewn within 2 s; one letter changed (or added at the start): only that one sewn again
// k.57 the lettering as the layout makes it (letteringPass, module 0's text pass): letters by text.letter;
//      letters already in one go with the font's S/E unchanged; the others sewn, their links in the letter
//      (its spec, number and glyph); the choices by hand follow the letters when the text changes
// k.58 module b's markers and commands (agreed with b, 06/12): letterMarkers (S/E as sewn, by letter
//      number, which by hand), snapToLetter, isLetterLink; k.lettering.split (nova.split on every member,
//      once) and k.lettering.setEnds (a point: only that end kept; null: back; absent: unchanged; one
//      nova shared by all members; unknown letter or no layout: the same document)

import { check, done } from "../core/testkit";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { fillRect, satin } from "./fontkit";
import { letteringDoc } from "./letteringFixture";
import { fromBody, toSign } from "./recipe/fromBody";
import { withoutRecipe } from "./recipe/without";
import { glyphEnds } from "./rtl";
import type { TextSpec } from "../../lib/text";
import { baseLetters, isLetterLink, letterMarkers, setLetterEnds, snapToLetter, splitLettering, carryManual, continuous, letteringPass, lettersOf, letterEnds, pointOf, refOf, resetManual, ruleEnds, sewCount, sewLetter, sewLettering, setManual, type LetteringNova, type PlacedLetter } from "./lettering";

const near = (a: Vec2 | undefined | null, b: Vec2, tol = 0.05) => !!a && Math.hypot(a[0] - b[0], a[1] - b[1]) <= tol;
const at = (objs: DesignObject[], dx: number, tag: string): DesignObject[] =>
  objs.map((o) => ({ ...o, id: `${tag}-${o.id}`, name: `${tag} ${o.name}`, paths: o.paths.map((sp) => ({ ...sp, nodes: sp.nodes.map((n) => ({ ...n, p: [n.p[0] + dx, n.p[1]] as Vec2 })) })) }));
const scaled = (objs: DesignObject[], k: number): DesignObject[] => objs.map((o) => ({ ...o, paths: o.paths.map((sp) => ({ ...sp, nodes: sp.nodes.map((n) => ({ ...n, p: [n.p[0] * k, n.p[1] * k] as Vec2 })) })) }));

// glyphs (mm, y down, baseline at 10): L in one go (stem down, then the foot to the right)
const L = [satin("s", 0, 0, 0, 10, 1.6), satin("f", 0, 10, 6, 10, 1.6)];
// H in the font's order left stem, right stem, bar: not in one go (from the left stem's foot to the right stem's top)
const H = (bar = 5) => [satin("l", 0, 0, 0, 10, 1.6), satin("r", 6, 0, 6, 10, 1.6), satin("b", 0, bar, 6, bar, 1.6)];
const I = [satin("i", 0, 0, 0, 10, 1.6)];

// --- k.41
check(continuous(L) && !continuous(H()), "k.41 the L is sewn in one go in the font's order, the H is not");
const l = sewLetter(L, glyphEnds(L)!.start, glyphEnds(L)!.end);
check(l.map((o) => o.id).join() === "s,f" && l.every((o, i) => o.paths === L[i].paths && o.link === L[i].link), "k.41 the L with the font's S and E: the font's order, nothing changed");

// --- k.42
const hE = glyphEnds(H())!;
const h = sewLetter(H(), hE.start, hE.end);
const satins = h.filter((o) => o.stitch.type === "satin");
const runs = h.filter((o) => o.stitch.type === "running");
check(satins.length === 3 && new Set(satins.map((o) => o.id.split("-")[0])).size === 3, `k.42 the H: its three columns sewn, each once (${h.map((o) => o.id).join()})`);
check(h.slice(0, -1).every((o) => o.link === "join" && !o.trimAfter) && !h.some((o) => o.link === "jump"), "k.42 no jump and no trim inside the letter: each object joined to the next");
check(runs.length > 0 && runs.every((o) => o.thread === satins[0].thread && o.visible !== false), "k.42 the links: running stitches of the letter's thread");
const inside = (p: Vec2) => H().some((o) => {
  const [a, b] = [o.paths[0].nodes.map((n) => n.p), o.paths[1].nodes.map((n) => n.p)];
  const xs = [...a, ...b].map((q) => q[0]);
  const ys = [...a, ...b].map((q) => q[1]);
  return p[0] >= Math.min(...xs) - 0.05 && p[0] <= Math.max(...xs) + 0.05 && p[1] >= Math.min(...ys) - 0.05 && p[1] <= Math.max(...ys) + 0.05;
});
check(runs.every((o) => o.paths[0].nodes.every((n) => inside(n.p))), "k.42 the links lie inside the columns (hidden under the satin)");
const firstEnd = (o: DesignObject) => o.start ?? (o.stitch.type === "satin" ? null : o.paths[0].nodes[0].p);
const lastEnd = (o: DesignObject) => o.end ?? (o.stitch.type === "satin" ? null : o.paths[0].nodes[o.paths[0].nodes.length - 1].p);
const S2: Vec2 = [0, 0];
const E2: Vec2 = [6, 10];
const h2 = sewLetter(H(), S2, E2);
// B180, rev 2895: a letter may be tied where it starts and where it ends, whatever its font says: the H, sewn in another order than its
// font's, and the L, sewn in its font's with «no ties» on all of it
const tiesOf = (l: Pick<PlacedLetter, "objs" | "font">) => sewLettering([{ letter: 1, char: "", ...l }])[0].map((o) => o.ties ?? "both");
const tied = {
  H: tiesOf({ objs: H().map((o, i) => ({ ...o, ties: (["start", "none", "end"] as const)[i] })), font: { start: [0, 0], end: [6, 5] } }),
  L: tiesOf({ objs: L.map((o) => ({ ...o, ties: "none" as const })) }),
};
for (const [ch, t] of Object.entries(tied)) check(["start", "both"].includes(t[0]) && ["end", "both"].includes(t.at(-1)!), `B180 a letter may be tied where it starts and where it ends, whatever its font says: ${ch} ${t}`);
const sOf = glyphEnds(h2);
check(near(sOf?.start, S2, 0.9) && near(sOf?.end, E2, 0.9), `k.42 S and E changed: the letter starts at S and ends at E (${sOf?.start} → ${sOf?.end}; ${firstEnd(h2[0])} ${lastEnd(h2[h2.length - 1])})`);

// --- k.43
const word: PlacedLetter[] = [
  { letter: 1, char: "I", objs: at(I, 0, "0") },
  { letter: 2, char: "H", objs: at(H(), 4, "1") },
  { letter: 3, char: "I", objs: at(I, 14, "2") },
];
const font = ruleEnds(word, 1, "font")!;
check(near(font.start, glyphEnds(word[1].objs)!.start) && near(font.end, glyphEnds(word[1].objs)!.end), "k.43 «font»: the Font Creator's S and E");
const nr = ruleEnds(word, 1, "near")!;
check(nr.start[0] < 4 + 1 && nr.end[0] > 10 - 1, `k.43 «near» (module m's autoEnds): S on the side of the letter before, E on the side of the letter after (${nr.start} → ${nr.end})`);
const fr = ruleEnds(word, 1, "far")!;
check(fr.start[0] > 10 - 1 && fr.end[0] < 4 + 1, `k.43 «far»: S on the side away from the letter before, E away from the letter after (${fr.start} → ${fr.end})`);
const first = ruleEnds(word, 0, "far")!;
check(near(first.start, glyphEnds(word[0].objs)!.start), "k.43 no letter before: the font's start");
const spaced: PlacedLetter[] = [word[0], { letter: 0, char: " ", objs: [] }, word[1]];
check(near(ruleEnds(spaced, 2, "near")!.start, ruleEnds(word, 1, "near")!.start), "k.43 a space between: the letter before is the one before the space");

// --- k.44
const T = [fillRect("a", 0, 0, 2, 10, 45), fillRect("b", 4, 0, 2, 10, 45), fillRect("c", 8, 0, 2, 10, 45)];
const t1 = sewLetter(T, [9, 5], [1, 5]);
check(t1[0].id === "c" && t1[t1.length - 1].id === "a" && t1.length === 3 && t1.every((o) => o.stitch.type === "fill"), `k.44 a tatami letter: the object holding S first, the one holding E last, no object added (${t1.map((o) => o.id)})`);
check(near(t1[0].start, [9, 5]) && near(t1[2].end, [1, 5]), "k.44 …starting on S and ending on E");

// --- k.45
const ref = refOf(H(), [6, 2])!;
check(ref.piece === 1 && Math.abs(ref.t - 0.2) < 0.02, `k.45 a point on the letter as a place: column 2, a fifth along (${JSON.stringify(ref)})`);
check(near(pointOf(scaled(H(), 2), ref), [12, 4]), "k.45 the letter twice as big: the place follows it");
check(near(pointOf(at(H(), 30, "x"), ref), [36, 2]), "k.45 the letter moved: the place follows it");
let nova: LetteringNova = { ends: "font" };
nova = setManual(nova, word, 1, "start", [10, 2]);
check(near(letterEnds(word, 1, nova)!.start, [10, 2]) && near(letterEnds(word, 1, nova)!.end, ruleEnds(word, 1, "font")!.end), "k.45 a start moved by hand wins over the rule; the end follows the rule");
check(JSON.stringify(Object.keys(nova.manual ?? {})) === '["2"]' && !!nova.manual?.[2]?.start && nova.manual[2].end === undefined && nova.manual[2].char === "H", "k.45 kept under the letter's number (text.letter, from 1: the H is 2), only the start (Architect, 06/12)");
const farNow = letterEnds(word, 1, { ...nova, ends: "far" })!;
check(near(farNow.start, [10, 2]) && near(farNow.end, ruleEnds(word, 1, "far")!.end), "k.45 the rule changed: the end not moved follows the new rule, the start by hand stays");
const moved = word.map((w) => ({ ...w, objs: scaled(w.objs, 1.5) }));
check(near(letterEnds(moved, 1, nova)!.start, [15, 3]), "k.45 the lettering 1.5 times bigger: the start by hand stays on its place on the letter");
nova = resetManual(nova, word, 1, "start");
check(!nova.manual?.[2] && near(letterEnds(word, 1, nova)!.start, font.start), "k.45 double click: back to the rule's start, nothing left by hand");
let both = setManual(setManual({ ends: "font" }, word, 1, "start", [10, 2]), word, 1, "end", [4, 8]);
both = resetManual(both, word, 1, "start");
check(near(letterEnds(word, 1, both)!.start, font.start) && near(letterEnds(word, 1, both)!.end, [4, 8]), "k.45 S and E by hand, double click on S: only S back to the rule, E stays by hand");
const entry = both.manual?.[2];
check(!!entry && entry.start === undefined && !!entry.end && entry.end.t >= 0 && entry.end.t <= 1 && Number.isInteger(entry.end.piece), "k.45 …the entry holds only the end, as in the standard (piece an integer, t from 0 to 1)");
check(!resetManual(both, word, 1, "end").manual?.[2], "k.45 double click on E too: nothing left by hand, the letter's entry goes");

// --- k.46
// the letters as the layout counts them (text.letter from 1; spaces and characters the font lacks do not count)
const L_ = (txt: string) => [...txt].filter((c) => c !== " ");
const m = { "1": { char: "c", start: { piece: 0, t: 0.5 } } };
check(JSON.stringify(carryManual(L_("ciao"), L_("Bciao"), m)) === JSON.stringify({ "2": m["1"] }), "k.46 «ciao» with S by hand on the c (letter 1), then «Bciao»: the S stays on the c (now letter 2)");
check(!Object.keys(carryManual(L_("ciao"), L_("iao"), m)).length, "k.46 the c deleted: its choice lost");
check(!Object.keys(carryManual(L_("ciao"), L_("xiao"), m)).length, "k.46 the c replaced: its choice lost");
const m2 = { "3": { char: "a", end: { piece: 0, t: 1 } } };
check(JSON.stringify(carryManual(L_("ciao"), L_("cio"), m2)) === "{}" && JSON.stringify(carryManual(L_("ciao"), L_("ci ao!"), m2)) === JSON.stringify({ "3": m2["3"] }), "k.46 the a: lost when deleted; a space before it does not count, it stays letter 3");
check(JSON.stringify(carryManual(L_("ciao"), L_("ciao"), m)) === JSON.stringify(m), "k.46 the text the same: everything kept");

// --- k.47
for (const [link, test] of [
  ["trim", (o: DesignObject) => o.trimAfter === true && o.link === undefined],
  ["jump", (o: DesignObject) => o.link === "jump" && !o.trimAfter],
  ["join", (o: DesignObject) => o.link === "join" && !o.trimAfter],
] as const) {
  const sewn = sewLettering(word, { link });
  const lasts = sewn.map((objs) => objs[objs.length - 1]);
  check(test(lasts[0]) && test(lasts[1]) && !lasts[2].trimAfter && lasts[2].link === undefined, `k.47 «${link}» between letters; nothing after the last`);
}
const asIs = sewLettering(word, {});
check(asIs[0][0].trimAfter === false && asIs[0][0].link === undefined, "k.47 no choice: as the font and Filum decide (nothing set)");

// --- k.48
const many: PlacedLetter[] = Array.from({ length: 50 }, (_, i) => ({ letter: i + 1, char: String.fromCharCode(65 + (i % 26)), objs: at(H(2 + i * 0.1), i * 8, `L${i}`) }));
const before = sewCount();
const t0 = Date.now();
const all = sewLettering(many, { ends: "near" });
const ms = Date.now() - t0;
check(sewCount() - before === 50 && all.every((objs) => objs.filter((o) => o.stitch.type === "satin").length === 3), `k.48 50 satin letters, each sewn (${sewCount() - before})`);
check(ms < 2000, `k.48 …within 2 seconds (${ms} ms)`);
const changed = many.map((x, i) => (i === 20 ? { letter: 21, char: "Z", objs: at(H(7.5), i * 8, "L20") } : x));
let n0 = sewCount();
sewLettering(changed, { ends: "font" });
n0 = sewCount();
const changed2 = changed.map((x, k) => (k === 30 ? { letter: 31, char: "Y", objs: at(H(8.5), k * 8, "L30") } : x));
sewLettering(changed2, { ends: "font" });
check(sewCount() - n0 === 1, `k.48 one letter changed: only that one sewn again (${sewCount() - n0})`);
n0 = sewCount();
const added = [{ letter: 1, char: "B", objs: at(H(9.1), -8, "B") }, ...changed2.map((x, i) => ({ ...x, letter: i + 2, objs: at(x.objs, 0, `n${i}`) }))];
sewLettering(added, { ends: "font" });
check(sewCount() - n0 === 1, `k.48 a letter added at the start (the others' numbers and ids change): only the new one sewn (${sewCount() - n0})`);

// --- k.57
const spec0 = { group: "g1", content: "ciao", font: "f", size: 10 } as unknown as TextSpec;
const laid = (content: string, nova?: TextSpec["nova"]) => {
  const spec = { ...spec0, content, ...(nova ? { nova } : {}) };
  // a layout: each letter's objects with the spec, its number (from 1, spaces not counted) and its glyph
  const chars = [...content].filter((c) => c !== " ");
  return {
    spec,
    objs: chars.flatMap((c, i) => {
      const g = c === "i" ? L : H();
      return at(g, i * 9, `${content}${i}`).map((o) => ({ ...o, text: { ...spec, letter: i + 1, glyph: c } }) as DesignObject);
    }),
  };
};
const a = laid("ciao");
check(lettersOf(a.objs)?.map((x) => `${x.letter}${x.char}`).join() === "1c,2i,3a,4o", "k.57 the letters by text.letter, with their glyphs");
const pa = letteringPass(a.spec, a.objs);
const li = pa.objs.filter((o) => o.text?.letter === 2);
check(li.map((o) => o.id).join() === a.objs.filter((o) => o.text?.letter === 2).map((o) => o.id).join() && li.every((o, k) => o.paths === a.objs.filter((x) => x.text?.letter === 2)[k].paths), "k.57 a letter already in one go with the font's S and E (the i, an L here): unchanged");
const lc = pa.objs.filter((o) => o.text?.letter === 1);
check(lc.some((o) => o.stitch.type === "running") && lc.every((o) => o.text?.group === "g1" && o.text?.glyph === "c") && lc.slice(0, -1).every((o) => o.link === "join"), "k.57 a letter not in one go: sewn, its links in the letter (its spec, number and glyph), no jump");
check(pa.spec === a.spec && pa.objs.every((o) => o.text?.group === "g1" && typeof o.text?.letter === "number"), "k.57 every object still in the lettering; the spec unchanged");
const outline = [{ ...a.objs[0], text: { ...a.spec } }];
check(letteringPass(a.spec, outline as DesignObject[]).objs === outline, "k.57 not an embroidery font (no text.letter): nothing changed");
const withS = setManual({}, lettersOf(a.objs)!, 0, "start", [6, 2]);
const prior = letteringPass({ ...a.spec, nova: withS as TextSpec["nova"] }, laid("ciao", withS as TextSpec["nova"]).objs).objs;
const b = laid("Bciao", withS as TextSpec["nova"]);
const pb = letteringPass(b.spec, b.objs, prior);
check(JSON.stringify(Object.keys(pb.spec.nova?.manual ?? {})) === '["2"]' && pb.spec.nova?.manual?.["2"].char === "c", `k.57 «ciao», S by hand on the c, then «Bciao»: the S on the c, now letter 2 (${JSON.stringify(pb.spec.nova?.manual)})`);
check(pb.objs.every((o) => JSON.stringify(o.text?.nova) === JSON.stringify(pb.spec.nova)), "k.57 …every object carries the renumbered choices");
const sAt = glyphEnds(pb.objs.filter((o) => o.text?.letter === 2))!.start;
check(near(sAt, [9 + 6, 2], 0.9), `k.57 …and the c (now letter 2) starts where the user put it (${sAt})`);
const pd = letteringPass(laid("iao").spec, laid("iao", withS as TextSpec["nova"]).objs, prior);
check(!pd.spec.nova?.manual, "k.57 the c deleted: its choice gone");

// --- k.58
// the last layout of g1 is «ciao» again (the checks above laid out «Bciao» and «iao» in the same group)
const sewnA = letteringPass(a.spec, a.objs).objs;
const marks = letterMarkers(sewnA)!;
check(marks.map((m) => `${m.letter}${m.char}`).join() === "1c,2i,3a,4o" && marks.every((m) => !m.manual.start && !m.manual.end), "k.58 a marker pair for each letter, by its number, none by hand");
const c1 = sewnA.filter((o) => o.text?.letter === 1);
check(near(marks[0].start, glyphEnds(c1)!.start) && near(marks[0].end, glyphEnds(c1)!.end), "k.58 the markers where the letter starts and ends as sewn in the document");
check(c1.some(isLetterLink) && !a.objs.some(isLetterLink), "k.58 isLetterLink: the links added in the letter, not the font's objects");
check(near(snapToLetter(sewnA, 1, [6.7, 3]), [6, 3], 0.05) && snapToLetter(sewnA, 9, [0, 0]) === null, "k.58 snapToLetter: onto the letter's shape (a column's middle); no such letter: null");
check(letterMarkers(outline as DesignObject[]) === null, "k.58 not a lettering «a rami»: no markers");
type Doc = Parameters<typeof splitLettering>[0];
const doc = { objects: [...sewnA, { ...a.objs[0], id: "other", text: undefined }] } as unknown as Doc;
const sp = splitLettering(doc, { group: "g1" });
const spNova = sp.objects[0].text?.nova;
check(!!spNova?.split && sp.objects.filter((o) => o.text?.group === "g1").every((o) => o.text?.nova === spNova && o.text?.letter !== undefined), "k.58 split: nova.split on every member (one object), the members still in the lettering");
check(splitLettering(sp, { group: "g1" }) === sp && splitLettering(doc, { group: "none" }) === doc, "k.58 split again, or no such lettering: the same document (no undo step)");
check(baseLetters("g1", sewnA)?.length === 4, "k.58 the pass keeps the letters as laid out, for setEnds");
const se = setLetterEnds(doc, { group: "g1", letter: 1, start: [6.4, 2] });
const seNova = se.objects[0].text?.nova;
check(!!seNova?.manual?.["1"]?.start && !seNova.manual["1"].end && seNova.manual["1"].char === "c", `k.58 setEnds with a start: only the start kept, by hand (${JSON.stringify(seNova?.manual)})`);
check(se.objects.filter((o) => o.text?.group === "g1").every((o) => o.text?.nova === seNova), "k.58 …one nova shared by every member (the letters keep one spec)");
check(near(pointOf(lettersOf(a.objs)![0].objs, seNova!.manual!["1"].start!), [6, 2], 0.05), "k.58 …snapped onto the letter as the layout made it");
check(letterMarkers(letteringPass(se.objects[0].text!, a.objs.map((o) => ({ ...o, text: { ...o.text!, nova: seNova } }))).objs)![0].manual.start, "k.58 …the marker shows it by hand");
const se2 = setLetterEnds(se, { group: "g1", letter: 1, end: [0, 9] });
check(!!se2.objects[0].text?.nova?.manual?.["1"]?.start && !!se2.objects[0].text?.nova?.manual?.["1"]?.end, "k.58 setEnds with an end, the start absent: the start unchanged");
const back = setLetterEnds(se2, { group: "g1", letter: 1, start: null, end: null });
check(!back.objects[0].text?.nova?.manual, "k.58 null for both: back to the font, the letter's entry gone");
check(setLetterEnds(doc, { group: "g1", letter: 9, start: [0, 0] }) === doc && setLetterEnds(doc, { group: "g1", letter: 1, end: null }) === doc && setLetterEnds(doc, { group: "none", letter: 1, start: [0, 0] }) === doc, "k.58 no such letter, nothing to put back, no such lettering: the same document");

const withNova = laid("ciao", { split: true });
const pn = letteringPass(withNova.spec, withNova.objs);
check(pn.objs.every((o) => o.text?.nova === withNova.spec.nova), "k.58 a lettering with nova laid out again: every object (sewn, from the cache, links, unchanged) carries the spec's one nova (module b, 06/12)");
const pn2 = letteringPass({ ...withNova.spec, nova: { split: true } }, laid("ciao", { split: true }).objs);
check(new Set(pn2.objs.map((o) => o.text?.nova)).size === 1, "k.58 …also the second time, the letters from the cache");
const fx = letteringDoc();
const fxSet = setLetterEnds(fx.doc, { group: fx.group, letter: 3, end: [27, 10] });
check(letterMarkers(fx.doc.objects)?.length === 4 && fx.doc.objects.some(isLetterLink) && fxSet !== fx.doc, "k.58 the fixture for other modules (letteringDoc): «ciao», links inside its letters, setEnds works on it");

// B173 (rev 2798, human decision-maker): the thread never goes to the dot of an i before its stem
{
  const i = [satin("stem", 0, 4, 0, 10, 1.6), satin("dot", 0, 0.4, 0, 2.6, 1.6)].map((o, k) => (k ? o : { ...o, trimAfter: true }));
  const r = at([satin("r", 0, 10, 0, 3.4, 1.6)], -2.6, "r");
  // as the thread takes it: into the dot from below, the side near the letter before
  const dotFirst = [satin("dot", 0, 2.6, 0, 0.4, 1.6), i[0]];
  check(toSign(r, dotFirst, 3) && !toSign(r, i, 3), "B173 from the letter before straight to the dot: seen");
  const l: PlacedLetter = { letter: 1, char: "i", objs: i };
  const sewn = fromBody(l, letterEnds([l], 0)!, 3)!;
  const dot = sewn.findIndex((o) => o.id === "dot");
  check(dot > 0 && sewn[0].paths[0].nodes[0].p[1] >= 4 && !sewn[dot].trimAfter && !!sewn[dot].nova?.letterPiece, `B173 into the stem, then the dot (${sewn.map((o) => o.id).join(" ")})`);
  // the lettering written again: its ids go to the objects in the same place (carryOver), or are new in a copy
  const lettering = sewn.map((o) => ({ ...o, text: { group: "g", content: "i", letter: 1, glyph: "i" } }) as unknown as DesignObject);
  const clean = (ids: string[]) => withoutRecipe({ objects: lettering.map((o, k) => ({ ...o, id: ids[k] })) } as unknown as StitchDocument).objects.map((o) => JSON.stringify(o.paths)).join();
  const own = lettering.map((o) => o.id);
  check(clean(own) === clean([...own].reverse()) && clean(own) === clean(own.map((_, k) => `n${k}`)), "B175 Ottimizza finds the letter as it was, whatever ids its objects have");
}

// B220, B222 (rev 2970, 2979): what a font sets on a column stays when the letter is sewn anew: its end, with the line after it
// leaving from there, and the cut to the next column
{
  // a stem down, then an arm from its middle: the program goes back up inside the stem
  const letter = (set: Partial<DesignObject> = {}) => [{ ...satin("stem", 0, 0, 0, 10, 1.6), ...set }, satin("arm", 0, 6, 6, 6, 1.6)];
  const e = glyphEnds(letter())!;
  const sewn = (set?: Partial<DesignObject>) => sewLetter(letter(set), e.start, e.end);
  const stem = (l: DesignObject[]) => l.find((o) => o.id === "stem")!;
  const after = (l: DesignObject[]) => l[l.indexOf(stem(l)) + 1];
  const from = (l: DesignObject[]) => after(l).paths[0].nodes[0].p;
  const [plain, end, same, cut] = [sewn(), sewn({ end: [0.8, 10] }), sewn({ end: [0, 10] }), sewn({ trimAfter: true })];
  check(!stem(plain).end && isLetterLink(after(plain)) && near(from(plain), [0, 10]), "B220 nothing set: a line from the stem's middle");
  check(near(stem(end).end, [0.8, 10]) && near(from(end), [0.8, 10]) && end.length === plain.length, "B220 the font's end is kept, and the line leaves from it");
  check(JSON.stringify(same) === JSON.stringify(plain), "B220 an end where the column ends by itself changes nothing");
  check(after(cut).id === "arm" && stem(cut).trimAfter && !stem(cut).link && cut.length === plain.length - 1, "B222 the font's cut is kept, without the line");
}

// B223 (rev 2985, human decision-maker's rule through the board): the underlay a font draws as lines stays under its columns
// when the letter is sewn anew
{
  const line = (id: string, pts: Vec2[]) => ({ ...satin(id, 0, 0, 0, 1, 1), stitch: { type: "running", length: 2, tolerance: 0.2, repeats: 1 }, paths: [{ closed: false, nodes: pts.map((p) => ({ p })) }] }) as unknown as DesignObject;
  const bare = (o: DesignObject) => ({ ...o, stitch: { ...o.stitch, centerWalk: false, contourUnderlay: false, zigzagUnderlay: false } }) as DesignObject;
  const columns = () => [bare(satin("stem", 0, 0, 0, 10, 2)), bare(satin("arm", 0, 6, 6, 6, 2))];
  const sewn = (under: DesignObject[]) => {
    const l = [...under, ...columns()], e = glyphEnds(columns())!;
    return sewLetter(l, e.start, e.end);
  };
  const of = (l: DesignObject[], id: string) => l.find((o) => o.id === id)!.stitch as Extract<DesignObject["stitch"], { type: "satin" }>;
  const [none, sides, middle] = [sewn([]), sewn([line("edges", [[-0.7, 0.2], [-0.7, 9.8], [0.7, 9.8], [0.7, 0.2]])]), sewn([line("centre", [[0, 0.2], [0, 9.8]])])];
  check(!of(none, "stem").contourUnderlay && !of(none, "stem").centerWalk, "B223 a font with no underlay: none added");
  check(of(sides, "stem").contourUnderlay && Math.abs(of(sides, "stem").contourInset - 0.3) < 0.02 && !of(sides, "arm").contourUnderlay && !sides.some((o) => o.id === "edges"), "B223 lines along both sides: the column's own, as far from them, and only where they were");
  check(of(middle, "stem").centerWalk && !of(middle, "stem").contourUnderlay, "B223 one line in the middle: the column's own centre walk");
  // a letter with a recipe: the font file keeps its lines apart (`drawn`), and they count as well
  const drawn = [{ ...line("x-ltr900", [[-0.7, 0.2], [-0.7, 9.8], [0.7, 9.8], [0.7, 0.2]]) }, ...columns()];
  const [kept, without] = [{ drawn }, {}].map((more) => sewLettering([{ letter: 1, char: "t", objs: columns(), ...more }])[0]);
  check(of(kept, "stem").contourUnderlay && !of(without, "stem").contourUnderlay, "B223 the lines the font file keeps apart: the same");
}

done("the lettering «a rami»: the letter's sewing (k.41–k.48, k.57, k.58)");
