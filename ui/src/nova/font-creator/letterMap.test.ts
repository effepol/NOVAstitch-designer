// Module k (Font Creator): the map of a letter for module r's path optimizer (letterMap.ts; agreed with
// r, 07/12, contract rev 1888).
// k.66 the pieces of a letter (satins with rails, middle, length and their two heads, in the sewing
//      direction; fills with their rings; runs of the letter's own line), the joints (a head on a head,
//      a head on a side with how far along, middles crossing), the parts standing apart, the font's S/E,
//      and the font's travel runs left out of the pieces, with the satins they lie in; isLetterLink knows r's -rpN

import { check, done } from "../core/testkit";
import type { DesignObject, Vec2 } from "../../types";
import { fillRect, run, satin } from "./fontkit";
import { glyphEnds } from "./rtl";
import { letterMap, lettersMaps, TOUCH } from "./letterMap";
import { isLetterLink } from "./lettering";

const near = (a: Vec2 | undefined, b: Vec2, tol = 1e-6) => !!a && Math.hypot(a[0] - b[0], a[1] - b[1]) <= tol;
const close = (a: number, b: number, tol = 1e-6) => Math.abs(a - b) <= tol;
const lettered = (objs: DesignObject[], letter: number, glyph: string): DesignObject[] =>
  objs.map((o) => ({ ...o, text: { letter, glyph } } as unknown as DesignObject));

// L: stem down, then the foot to the right (a head on a head)
const L = lettered([satin("s", 0, 0, 0, 10, 1.6), satin("f", 0, 10, 6, 10, 1.6)], 1, "L");
const l = letterMap(L);
check(l.letter === 1 && l.glyph === "L" && l.tol === TOUCH, "k.66 the letter's number and glyph, and the tolerance");
check(l.pieces.map((p) => `${p.id}:${p.kind}`).join() === "s:satin,f:satin", "k.66 the pieces in the font's order");
const s0 = l.pieces[0];
check(near(s0.middle![0], [0, 0]) && near(s0.middle![s0.middle!.length - 1], [0, 10]) && close(s0.length!, 10), "k.66 a satin's middle, from end 0 to end 1, and its length in mm");
check(!!s0.heads && close(Math.hypot(s0.heads[0][0][0] - s0.heads[0][1][0], s0.heads[0][0][1] - s0.heads[0][1][1]), 1.6) && near(s0.heads[1][0], s0.rails![0][s0.rails![0].length - 1]), "k.66 a satin's two heads, rail to rail");
check(l.joints.length === 1 && l.joints[0].kind === "end-end" && close(l.joints[0].atA, 10) && close(l.joints[0].atB, 0) && l.joints[0].a === "s" && l.joints[0].b === "f", `k.66 L: one joint, the stem's end on the foot's start (${JSON.stringify(l.joints)})`);
check(l.parts.length === 1 && near(l.fontEnds?.start, glyphEnds(L)!.start) && near(l.fontEnds?.end, glyphEnds(L)!.end), "k.66 one part; the font's S and E");

// a reversed satin: its rails and middle in the sewing direction
const R = lettered([{ ...satin("r", 0, 0, 0, 10, 1.6), stitch: { ...satin("r", 0, 0, 0, 10, 1.6).stitch, reverse: true } } as DesignObject], 1, "I");
check(near(letterMap(R).pieces[0].middle![0], [0, 10]), "k.66 a satin sewn the other way: end 0 is where it starts");

// H: two stems and the bar between them (a head on a side, 5 mm along each stem)
const H = lettered([satin("l", 0, 0, 0, 10, 1.6), satin("r", 6, 0, 6, 10, 1.6), satin("b", 0, 5, 6, 5, 1.6)], 2, "H");
const h = letterMap(H);
const onL = h.joints.find((j) => j.a === "b" && j.b === "l");
const onR = h.joints.find((j) => j.a === "b" && j.b === "r");
check(h.joints.length === 2 && onL?.kind === "end-side" && onR?.kind === "end-side" && close(onL.atB, 5) && close(onR.atB, 5) && close(onL.atA, 0) && close(onR.atA, 6), `k.66 H: the bar's heads on the stems' sides, 5 mm along (${JSON.stringify(h.joints)})`);
check(h.parts.length === 1, "k.66 H: one part");

// X: two strokes crossing in the middle
const X = lettered([satin("a", 0, 0, 6, 10, 1.6), satin("c", 6, 0, 0, 10, 1.6)], 3, "X");
const x = letterMap(X);
check(x.joints.length === 1 && x.joints[0].kind === "cross" && near(x.joints[0].at, [3, 5], 1e-6) && close(x.joints[0].atA, x.pieces[0].length! / 2, 1e-6), `k.66 X: the middles cross (${JSON.stringify(x.joints)})`);

// i: the stem and the dot (a fill) apart
const I = lettered([satin("i", 0, 3, 0, 10, 1.6), fillRect("dot", -0.8, 0, 1.6, 1.6, 0)], 4, "i");
const i = letterMap(I);
check(i.pieces[1].kind === "fill" && i.pieces[1].rings?.length === 1 && i.joints.length === 0 && i.parts.length === 2 && i.parts.map((p) => p.join()).join("|") === "i|dot", "k.66 i: the dot apart, a fill with its ring; two parts");

// the font's travel run: not a piece, listed with the satin it lies in; a line of the letter's own stays a piece
const T = lettered([satin("a", 0, 0, 0, 10, 1.6), run("t", [[0.7, 10], [3, 9.8], [6, 9.4]]), satin("b", 6, 10, 0, 10, 1.6)], 5, "T");
const t = letterMap(T);
check(t.pieces.map((p) => p.id).join() === "a,b" && t.travel.length === 1 && t.travel[0].id === "t" && t.travel[0].in.join() === "a,b", `k.66 the font's travel run left out of the pieces, with the satins it lies in (${JSON.stringify(t.travel)})`);
const own = letterMap(lettered([satin("a", 0, 0, 0, 10, 1.6), run("w", [[0, 10], [0, 14]])], 6, "j"));
check(own.pieces.map((p) => `${p.id}:${p.kind}`).join() === "a:satin,w:running" && own.travel.length === 0 && own.joints.length === 1 && own.joints[0].kind === "end-end" && [own.joints[0].a, own.joints[0].b].sort().join() === "a,w", "k.66 a run of the letter's own line: a piece, touching the satin");

// a lettering: one map per letter, in order; not a lettering: null
const maps = lettersMaps([...L, ...H]);
check(maps?.map((m) => `${m.letter}${m.glyph}`).join() === "1L,2H", "k.66 a lettering: one map per letter");
check(lettersMaps([satin("z", 0, 0, 0, 10, 1.6)]) === null, "k.66 not a lettering: null");

// module r's runs count as links of the letter (module b's markers), as k's own
check(isLetterLink(run("g-1a-rp3", [[0, 0], [1, 0]])) && isLetterLink(run("g-1a-ltr2", [[0, 0], [1, 0]])) && !isLetterLink(run("g-1a-rpx", [[0, 0], [1, 0]])) && !isLetterLink(run("g-1a", [[0, 0], [1, 0]])), "k.66 isLetterLink: k's -ltrN and r's -rpN");

done("the map of a letter for module r (k.66)");
