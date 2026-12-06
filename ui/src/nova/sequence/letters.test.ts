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
import { DEFAULT_TEXT, type TextNova } from "../../lib/text";
import { registerCommand } from "../core/commands";
import { letterMarkers } from "../font-creator/lettering";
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

/** «ciao»: c (two objects and a link inside), i, a, o; one lettering. */
function ciao(nova: TextNova = {}): StitchDocument {
  const spec = { ...DEFAULT_TEXT, group: "T", anchor: [0, 0], thread: "t1", borderThread: "t1", font: "Prova", content: "ciao", nova };
  const at = (id: string, letter: number, glyph: string, x: number, name = id): DesignObject =>
    square("A", { id, name, paths: [{ closed: false, nodes: [[x, 0], [x + 4, 0], [x + 4, 6]].map((p) => ({ p: p as Vec2 })) }], text: { ...spec, letter, glyph } as never });
  return {
    ...emptyDoc(),
    threads: [{ id: "t1", name: "Rosso", color: "#cc0000", brand: "", code: "" }],
    objects: [square("A"), at("c1", 1, "c", 10), at("cL", 1, "c", 14, "c · link"), at("c2", 1, "c", 18), at("i1", 2, "i", 30), at("a1", 3, "a", 40), at("o1", 4, "o", 50), square("B")],
  };
}
const rowsOf = (doc: StitchDocument) => panelRows(doc).flatMap((r) => (r.kind === "object" ? [r.row] : []));

// without module k: as before
{
  const doc = { ...ciao({ split: true }) };
  check(!withLetters(), "without module k: its commands are not there");
  check(rowsOf(doc).length === 3, `a lettering is one row, even split (${rowsOf(doc).length} rows)`);
  check(rowMenu(rowsOf(ciao())[1]).length === 0, "no «Spezza in caratteri»");
  s().setDoc(ciao());
  s().select(["c1"]);
  check(selectedLettering(s().doc, s().selection) === null && !inLetter(s().doc, s().doc.objects[1]) && !inBranch("cL"), "no pins per letter, the objects keep their S and E");
  check(startEndMarks(s().doc, fullPlan(s().doc)).some((m) => m.objId === "cL"), "the «Inizio e fine» view as before");
}

// module k there: its two commands (fakes keeping the calls; the arguments agreed on 06/12)
const calls: { id: string; p: Record<string, unknown> }[] = [];
const fake = (id: string, apply: (doc: StitchDocument, p: never) => StitchDocument) =>
  registerCommand({ id, label: { it: id, en: id }, apply: (doc, p: never) => (calls.push({ id, p }), apply(doc, p)) });
// one TextNova for all the lettering's objects (the same on every object: module 0's settleTexts compares it as one value)
const withNova = (doc: StitchDocument, group: string, f: (n: TextNova) => TextNova) => {
  const nova = f(doc.objects.find((o) => o.text?.group === group)?.text?.nova ?? {});
  return { ...doc, objects: doc.objects.map((o) => (o.text?.group === group ? { ...o, text: { ...o.text, nova } } : o)) };
};
fake("k.lettering.split", (doc, p: { group: string }) => withNova(doc, p.group, (n) => (n.split ? n : { ...n, split: true })));
fake("k.lettering.setEnds", (doc, p: { group: string; letter: number; start?: Vec2 | null; end?: Vec2 | null }) =>
  withNova(doc, p.group, (n) => {
    const m = { ...(n.manual ?? {}) };
    const cur = { ...(m[p.letter] ?? { char: "?" }) } as Record<string, unknown>;
    for (const k of ["start", "end"] as const) if (k in p) (p[k] ? (cur[k] = { piece: p[k]![0], t: p[k]![1] }) : delete cur[k]);
    if (cur.start || cur.end) m[p.letter] = cur as never;
    else delete m[p.letter];
    return { ...n, manual: m };
  }),
);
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
  check(rows.map((r) => r.ids.join("+")).join(" ") === "A c1+cL+c2 i1 a1 o1 B", `split: a row per letter, the link with its letter (${rows.map((r) => r.ids.join("+")).join(" ")})`);
  check(rows.slice(1, 5).map((r) => r.letter?.n).join() === "1,2,3,4" && rows[1].key === "c1", "each row knows its letter (text.letter)");
  check(rows.slice(1, 5).every((r) => rowMenu(r).length === 0), "split: no «Spezza in caratteri» any more (it stays split)");
  check(t("b.letters.row", { char: "c", text: "ciao" }) === "«c» · ciao", "a letter's row: its character and the lettering");
}

// 2. the selected lettering: S and E per letter
const pinsNow = () => letterPins(s().doc, "T");
{
  s().setDoc(ciao({ split: true }));
  s().select(["i1"]);
  check(selectedLettering(s().doc, s().selection) === "T", "a letter selected: its lettering's pins");
  check(selectedLettering(s().doc, ["i1", "A"]) === null, "with another object: none");
  const marks = letterMarkers(s().doc.objects.filter((o) => o.text?.group === "T"))!;
  check(pinsNow().length === 2 * marks.length && marks.length === 4, `one S and one E per letter (${pinsNow().length})`);
  check(pinsNow().every((p, k) => { const m = marks[k >> 1]; return p.letter === m.letter && p.p === (p.kind === "start" ? m.start : m.end) && p.auto; }), "where module k says, automatic");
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
  check(drag(2, "end", [33.2, 5.7]), "the E of «i» taken by the drag");
  const c = calls.at(-1)!;
  check(c.id === "k.lettering.setEnds" && c.p.group === "T" && c.p.letter === 2 && Array.isArray(c.p.end) && !("start" in c.p), `k.lettering.setEnds { group, letter, end } only the end moved (${JSON.stringify(c.p)})`);
  check(s().past.length === past + 1, "one undo step");
  const e = pinsNow().find((m) => m.letter === 2 && m.kind === "end")!;
  check(!e.auto && pinsNow().filter((m) => !m.auto).length === 1, "that end set by hand, the others as before");
  check(s().selection.join() === "i1", "the selection stays");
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
  check(!marks.some((m) => m.objId === "cL") && marks.filter((m) => s().doc.objects.find((o) => o.id === m.objId)?.text).length === 8, "«Inizio e fine»: one S and one E per letter, none for the link inside «c»");
  check(inBranch("cL") && inBranch("c2") && !inBranch("A"), "the S and E handles of the objects of a letter are not shown (its letter's are)");
}

done("Lettering «a rami»: «Spezza in caratteri» and the S and E per letter");
