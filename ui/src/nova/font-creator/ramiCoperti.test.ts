// Module k (Font Creator): the lettering «a rami», the font's own travel runs (07/12, from module b's
// study of AGS Garamond «GRAND / HOTEL / ETDE / MILAN»: the links passed over columns already sewn).
// k.64 a letter of satins with the font's travel runs between them, each starting or ending on a satin's
//      end rung but up to 1 mm from its middle: in one go (continuous measures to the whole rung), so with
//      the font's S and E the font's order is kept and every run stays under the column sewn after it;
//      with other S/E the font's runs go (they lie wholly inside the satins) and the satins get links
//      of their own; a running piece outside the satins is not a travel run: the letter keeps it

import { check, done } from "../core/testkit";
import { satin, run } from "./fontkit";
import { glyphEnds } from "./rtl";
import { uncoveredStretches } from "../satin-tools/split";
import { continuous, isLetterLink, sewLetter, withoutTravel } from "./lettering";

// the font's order: stem down, travel run inside the foot (from 0.7 mm right of the stem's end to 0.6 mm
// above the foot's start), the foot from right to left
const G = () => [satin("a", 0, 0, 0, 10, 1.6), run("r", [[0.7, 10], [3, 9.8], [6, 9.4]]), satin("b", 6, 10, 0, 10, 1.6)];

check(continuous(G()), "k.64 a run starting on the satin's end rung 0.7 mm from its middle, and ending on the next one's first rung: in one go");
const e = glyphEnds(G())!;
const font = sewLetter(G(), e.start, e.end);
check(font.map((o) => o.id).join() === "a,r,b" && font.every((o, i) => o.paths === G()[i].paths || JSON.stringify(o.paths) === JSON.stringify(G()[i].paths)), `k.64 the font's S and E: the font's order, nothing changed (${font.map((o) => o.id).join()})`);
check(uncoveredStretches(font).length === 0, "k.64 the font's run lies under the column sewn after it");

check(withoutTravel(G()).map((o) => o.id).join() === "a,b", "k.64 the font's travel run, wholly inside the satins, is recognised");
const out = run("o", [[0.7, 10], [3, 14]]);
check(withoutTravel([...G(), out]).length === 4, "k.64 a running piece outside the satins: not a travel run, the letter keeps everything");

const other = sewLetter(G(), e.end, e.start);
const runs = other.filter((o) => o.stitch.type === "running");
check(!other.some((o) => o.id === "r") && runs.every(isLetterLink), `k.64 other S/E: the font's run goes, the links are the letter's own (${other.map((o) => o.id).join()})`);
check(other.filter((o) => o.stitch.type === "satin").length === 2, "k.64 other S/E: both columns sewn, once each");

done("the font's travel runs in a lettering «a rami» (k.64)");
