// Module b — lettering «a rami» (contract, «Scritte: ogni lettera come un gruppo a rami», release
// 1.0, 06/12), with module k's commands as agreed on 06/12: «Spezza in caratteri» in the menu of a
// lettering's row (k.lettering.split { group }), one row per letter once split; the selected
// lettering's S and E per letter, dragged along the letter and given to k.lettering.setEnds
// { group, letter, start? | end? } at the release (only the end moved), a double click puts one
// back (null); the link objects inside a letter show no S and E of their own. Without module k,
// all as before.

import { check, done } from "../core/testkit";
import { useStore, emptyDoc } from "../../store";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { DEFAULT_TEXT, type TextNova, type TextSpec } from "../../lib/text";
import { registerCommand, runCommand } from "../core/commands";
import { isLetterLink, letterMarkers, letteringPass, setLetterEnds, splitLettering } from "../font-creator/lettering";
import { satin } from "../font-creator/fontkit";
import { panelRows } from "./rows";
import { rowMenu } from "./SequencePanel";
import type { MenuItem } from "../../components/menuModel";
import { clickLetterEnd, dragLetterEnd, inLetter, letterPins, selectedLettering, withLetters } from "./letters";
import { startEndMarks } from "./overlay";
import { inBranch } from "./branch";
import { square } from "./fixture";
import { setLanguage, t } from "../core/i18n";
import { fullPlan } from "./dst";
import "./texts";

const s = () => useStore.getState();
setLanguage("it");
const SCALE = 20;
const near = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-6;

// «ciao» as module k's tests lay it out (rami.test, k.57): an H-shaped glyph for c, a and o (three
// satin columns, not in one go: module k sews them with links inside the letter), an L for i
const L = [satin("s", 0, 0, 0, 10, 1.6), satin("f", 0, 10, 6, 10, 1.6)];
const H = () => [satin("l", 0, 0, 0, 10, 1.6), satin("r", 6, 0, 6, 10, 1.6), satin("b", 0, 5, 6, 5, 1.6)];
const moved = (objs: DesignObject[], dx: number, tag: string): DesignObject[] =>
  objs.map((o) => ({ ...o, id: `${tag}${o.id}`, name: `${tag} ${o.name}`, thread: "t1", paths: o.paths.map((sp) => ({ ...sp, nodes: sp.nodes.map((n) => ({ ...n, p: [n.p[0] + dx, n.p[1] + 30] as Vec2 })) })) }));
function ciao(nova?: TextNova): StitchDocument {
  const spec = { ...DEFAULT_TEXT, group: "T", anchor: [0, 30], thread: "t1", borderThread: "t1", font: "f", size: 10, content: "ciao", ...(nova ? { nova } : {}) } as TextSpec;
  const laid = [..."ciao"].flatMap((c, i) => moved(c === "i" ? L : H(), i * 9, `${c}${i}`).map((o) => ({ ...o, text: { ...spec, letter: i + 1, glyph: c } }) as DesignObject));
  return {
    ...emptyDoc(),
    threads: [{ id: "t1", name: "Rosso", color: "#cc0000", brand: "", code: "" }],
    objects: [square("A"), ...letteringPass(spec, laid).objs, square("B")],
  };
}
/** The objects of letter `n` of the lettering, in sewing order; the link objects module k added inside the «c». */
const ofLetter = (doc: StitchDocument, n: number) => doc.objects.filter((o) => o.text?.letter === n).map((o) => o.id);
const linkInC = (doc: StitchDocument) => doc.objects.find((o) => o.text?.letter === 1 && isLetterLink(o))!.id;
const rowsOf = (doc: StitchDocument) => panelRows(doc).flatMap((r) => (r.kind === "object" ? [r.row] : []));

// without module k: as before
{
  const doc = { ...ciao({ split: true }) };
  check(!withLetters(), "without module k: its commands are not there");
  check(rowsOf(doc).length === 3, `a lettering is one row, even split (${rowsOf(doc).length} rows)`);
  check(rowMenu(rowsOf(ciao())[1]).length === 0, "no «Spezza in caratteri»");
  s().setDoc(ciao());
  const c = ofLetter(s().doc, 1);
  s().select(c);
  check(selectedLettering(s().doc, s().selection) === null && !inLetter(s().doc, s().doc.objects[1]) && !inBranch(linkInC(s().doc)), "no pins per letter, the objects keep their S and E");
  check(startEndMarks(s().doc, fullPlan(s().doc)).some((m) => m.objId === linkInC(s().doc)), "the «Inizio e fine» view as before");
}

// module k there: its two commands, as its install registers them (each call kept, to check the arguments)
const calls: { id: string; p: Record<string, unknown> }[] = [];
const kept = <P,>(id: string, apply: (doc: StitchDocument, p: P) => StitchDocument) =>
  registerCommand<P>({ id, label: { it: id, en: id }, apply: (doc, p) => (calls.push({ id, p: p as Record<string, unknown> }), apply(doc, p)) });
kept("k.lettering.split", splitLettering);
kept("k.lettering.setEnds", setLetterEnds);
check(withLetters(), "module k there: its commands are registered");

// 1. «Spezza in caratteri» in the row's menu; split: one row per letter, it stays split
{
  s().setDoc(ciao());
  const row = rowsOf(s().doc)[1];
  check(rowsOf(s().doc).length === 3 && row.text, "not split: the lettering is one row");
  const menu = rowMenu(row).filter((m): m is Exclude<MenuItem, "-"> => m !== "-");
  check(menu.length === 1 && menu[0].label === t("b.letters.split") && menu[0].label === "Spezza in caratteri", `the row's menu: «Spezza in caratteri» (${menu.map((m) => m.label)})`);
  check(rowMenu(rowsOf(s().doc)[0]).length === 0, "an ordinary object's row: no menu of its own");
  const past = s().past.length;
  menu[0].run?.();
  check(calls.at(-1)?.id === "k.lettering.split" && JSON.stringify(calls.at(-1)?.p) === '{"group":"T"}', `k.lettering.split { group } (${JSON.stringify(calls.at(-1))})`);
  check(s().past.length === past + 1, "one undo step");
  const rows = rowsOf(s().doc);
  const want = ["A", ...[1, 2, 3, 4].map((n) => ofLetter(s().doc, n).join("+")), "B"].join(" ");
  check(rows.map((r) => r.ids.join("+")).join(" ") === want && rows[1].ids.includes(linkInC(s().doc)), `split: a row per letter, the links with their letter (${rows.map((r) => r.ids.join("+")).join(" ")})`);
  check(rows.slice(1, 5).map((r) => `${r.letter?.n}${r.letter?.char}`).join() === "1c,2i,3a,4o", "each row knows its letter (text.letter) and its character");
  check(rows.slice(1, 5).every((r) => rowMenu(r).length === 0), "split: no «Spezza in caratteri» any more (it stays split)");
  check(t("b.letters.row", { char: "c", text: "ciao" }) === "«c» · ciao", "a letter's row: its character and the lettering");
}

// 2. the selected lettering: S and E per letter
const pinsNow = () => letterPins(s().doc, "T");
{
  s().setDoc(ciao());
  runCommand("k.lettering.split", { group: "T" });
  s().select(ofLetter(s().doc, 2));
  check(selectedLettering(s().doc, s().selection) === "T", "a letter selected: its lettering's pins");
  check(selectedLettering(s().doc, [...ofLetter(s().doc, 2), "A"]) === null, "with another object: none");
  const marks = letterMarkers(s().doc.objects.filter((o) => o.text?.group === "T"))!;
  check(pinsNow().length === 2 * marks.length && marks.length === 4, `one S and one E per letter (${pinsNow().length})`);
  check(pinsNow().every((p, k) => { const m = marks[k >> 1]; return p.letter === m.letter && near(p.p, p.kind === "start" ? m.start : m.end) && p.auto; }), "where module k says, automatic");
}

/** Drags a letter's pin from where it is to `to`. */
function drag(letter: number, which: "start" | "end", to: Vec2): boolean {
  const from = pinsNow().find((m) => m.letter === letter && m.kind === which)!.p;
  if (!dragLetterEnd({ kind: "start", p: from, info: { scale: SCALE } })) return false;
  dragLetterEnd({ kind: "move", p: to, info: { scale: SCALE } });
  dragLetterEnd({ kind: "end", p: to, info: { scale: SCALE } });
  return true;
}
{
  const past = s().past.length;
  check(!dragLetterEnd({ kind: "start", p: [200, 200], info: { scale: SCALE } }), "a press away from the pins is Filum's");
  check(drag(2, "end", [9.3, 36.2]), "the E of «i» taken by the drag (dropped on its stem)");
  const c = calls.at(-1)!;
  check(c.id === "k.lettering.setEnds" && c.p.group === "T" && c.p.letter === 2 && Array.isArray(c.p.end) && !("start" in c.p), `k.lettering.setEnds { group, letter, end } only the end moved (${JSON.stringify(c.p)})`);
  check(s().past.length === past + 1, "one undo step");
  const e = pinsNow().find((m) => m.letter === 2 && m.kind === "end")!;
  check(!e.auto && pinsNow().filter((m) => !m.auto).length === 1, "that end set by hand, the others as before");
  check(s().selection.length > 0 && s().selection.every((id) => s().doc.objects.find((o) => o.id === id)?.text?.group === "T"), "the lettering stays selected");
  // a double click on it: back to the font's or the rule's
  const n = calls.length;
  clickLetterEnd(e.p, SCALE, 1000);
  check(calls.length === n, "one click: nothing");
  clickLetterEnd(e.p, SCALE, 1300);
  check(calls.length === n + 1 && calls.at(-1)!.p.end === null && !("start" in calls.at(-1)!.p), `a double click: k.lettering.setEnds { end: null } (${JSON.stringify(calls.at(-1)!.p)})`);
  check(pinsNow().every((m) => m.auto), "back to automatic");
  const auto = pinsNow().find((m) => m.letter === 3 && m.kind === "start")!;
  clickLetterEnd(auto.p, SCALE, 5000);
  clickLetterEnd(auto.p, SCALE, 5200);
  check(calls.length === n + 1, "a double click on an automatic pin: nothing to put back");
}

// 3. the objects of a letter show no S and E of their own (the link objects never)
{
  const marks = startEndMarks(s().doc, fullPlan(s().doc));
  const link = linkInC(s().doc);
  check(!marks.some((m) => m.objId === link) && marks.filter((m) => s().doc.objects.find((o) => o.id === m.objId)?.text).length === 8, "«Inizio e fine»: one S and one E per letter, none for the link inside «c»");
  check(inBranch(link) && ofLetter(s().doc, 1).every(inBranch) && !inBranch("A"), "the S and E handles of the objects of a letter are not shown (its letter's are)");
}

done("Lettering «a rami»: «Spezza in caratteri» and the S and E per letter");
