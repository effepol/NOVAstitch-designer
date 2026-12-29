// Module q, Filati Creator: the list of colours, the paste from a spreadsheet,
// the copies, what is said before saving, save and open again, the .gpl.

import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { check, done } from "../core/testkit";
import { setLanguage, t } from "../core/i18n";
import { checkPreset } from "../preset-files/check";
import { BASE_ID } from "../base-presets/base";
import type { PresetStore } from "../preset-files/folder";
import { newId } from "../preset-files/identity";
import type { Preset } from "../preset-files/types";
import { registerBasePresets, setPresetStore } from "../preset-creator/store";
import { chartColours } from "../thread-charts/read";
import { codesAsNames, coloursOf, doubleCodes, editAt, found, gplOf, insertAt, moved, nameless, newData, removeAt, repeated, sorted, withoutRepeated, withText, type Colour } from "./model";
import { issuesOf, skippedText } from "./Panel";
import { cells, pasted, readColour } from "./paste";
import { copied, includedId, threadSession as session } from "./session";
import it from "./it.json";
import en from "./en.json";

const C = (code: string, name: string, color: string, more = {}): Colour => ({ name, color, ...(code ? { code } : {}), ...more });
const chart = (threads: Colour[], more = {}): Preset => ({ type: "threadChart", id: newId(), rev: 1, name: "Cotone di casa", data: { brand: "Esempio", threads }, ...more });
const codes = (d: { [k: string]: unknown }) => coloursOf(d).map((c) => c.code ?? "-").join();

async function run() {
  setLanguage("it");
  const list = [C("0147", "Rosso", "#c4161c", { lab: [42, 63, 41], meters: 1000 }), C("20", "Blu", "#1e3f8a"), C("3", "Écru", "#ece0c0"), C("", "Nero", "#111111")];
  const d = { ...newData(list, "Esempio"), nota: "x" };

  // ---- the list
  check(codes(moved(d, 0, 2)) === "20,3,0147,-" && codes(moved(d, 3, 0)) === "-,0147,20,3" && moved(d, 1, 9) === d && moved(d, 1, 1) === d, "a colour moved, and nothing when it stays");
  const red = coloursOf(editAt(d, 0, { name: "Rosso vivo" }))[0];
  check(JSON.stringify(red.lab) === "[42,63,41]" && red.meters === 1000, "a new name: what else the colour has stays");
  const pink = coloursOf(editAt(d, 0, { color: "#ff8080" }))[0];
  check(!("lab" in pink) && pink.meters === 1000 && !("code" in coloursOf(editAt(d, 0, { code: "" }))[0]), "a new colour: the measured values go; an empty code is no field");
  check(codes(removeAt(d, 1)) === "0147,3,-" && codes(insertAt(d, 1, [C("9", "a", "#000000")])) === "0147,9,20,3,-" && insertAt(d, 0, []).nota === "x", "added and taken away, the rest of the data kept");
  check(codes(sorted(d, "code")) === "3,20,0147,-" && codes(sorted(d, "name")) === "20,3,-,0147", "in order: 3 before 20, no code last, accents apart");
  const hues = sorted(newData([C("1", "", "#0000ff"), C("2", "", "#ffffff"), C("3", "", "#ff0000"), C("4", "", "#000000"), C("5", "", "#00ff00")]), "hue");
  check(codes(hues) === "2,4,3,5,1", `by hue: the greys from light to dark, then red, green, blue (${codes(hues)})`);
  check(found(list, "ecru").join() === "2" && found(list, "014").join() === "0" && found(list, "#C4161C").join() === "0" && found(list, "").length === 4 && !found(list, "rosso blu").length, "the search: name, code, colour");
  check(!("series" in withText({ ...d, series: "40" }, "series", "")) && withText(d, "brand", "").brand === "", "an empty series is no field; an empty brand is said");

  // ---- the paste
  const P = (s: string) => pasted(s).colours.map((c) => `${c.code ?? "-"}|${c.name}|${c.color}`).join(" ");
  check(P("0010\tBianco\t#F4F4EE\r\n0147\tRosso\t#C4161C\r\n") === "0010|Bianco|#f4f4ee 0147|Rosso|#c4161c", "from a spreadsheet: the zeros of the codes stay");
  check(P("Nome;Codice;Colore\nBianco;0010;f4f4ee") === "0010|Bianco|#f4f4ee", "a CSV with headings, in another order, no #");
  check(P("Code,Name,R,G,B\n12,Red,196,22,28") === "12|Red|#c4161c" && P("12\tRed\t196\t22\t28") === "12|Red|#c4161c", "R, G and B in three columns, with headings and without");
  check(P('7,"Verde, scuro",#0a5') === "7|Verde, scuro|#00aa55" && P("7,Verde,rgb(1, 2, 3)") === "7|Verde|#010203", "quotes, short colours, rgb()");
  check(P("Rosso\t0147\t#c4161c\nBlu\t0210\t#1e3f8a") === "0147|Rosso|#c4161c 0210|Blu|#1e3f8a", "name first: the column with the digits is the code");
  check(P("123456\tRosso\tc4161c\n234567\tBlu\t1e3f8a") === "123456|Rosso|#c4161c 234567|Blu|#1e3f8a", "six digit codes are not the colour");
  check(P("ff0000\t100000\tRosso\n00ff00\t100001\tVerde") === "100000|Rosso|#ff0000 100001|Verde|#00ff00" && P("111111\tNero\t222222") === "111111|Nero|#222222", "nor when the colour comes first; digits only on both sides: the last");
  check(P("#c4161c\n#1e3f8a") === "-||#c4161c -||#1e3f8a" && P("0147\t#c4161c") === "0147||#c4161c" && P("Rosso vivo\t#c4161c") === "-|Rosso vivo|#c4161c", "only colours, or one column with them");
  const bad = pasted("1\tUno\t#111111\n\n2\tDue\tnero\n3\tTre\t#333333\n");
  check(bad.colours.length === 2 && bad.skipped.join() === "3", "a line with no colour is left out and said, an empty one is not");
  const say = () => [[7], [7, 9], [2, 7, 9], [1, 2, 3, 4, 5, 6, 7, 8]].map(skippedText).join("|");
  const inItalian = say();
  setLanguage("en");
  check(inItalian === "Riga 7: colore non leggibile|Righe 7 e 9: colore non leggibile|Righe 2, 7 e 9: colore non leggibile|Righe 1, 2, 3, 4, 5 e altre 3: colore non leggibile" && say().startsWith("Line 7: the colour cannot be read|Lines 7 and 9: the colour"), `which lines, by number (${inItalian})`);
  setLanguage("it");
  check(!pasted("").colours.length && !pasted("ciao").colours.length && pasted("ciao").skipped.join() === "1" && !pasted("Codice\tNome\tColore").colours.length, "nothing to read: nothing");
  check(readColour("300,1,1") === null && readColour("#12345") === null && readColour("rgb(1 2 3)") === "#010203" && cells('a\t"b\nc"\nd')[1].line === 3, "what is not a colour; lines counted through a cell of two");
  const many = Array.from({ length: 900 }, (_, i) => `${i}\tColore ${i}\t#${(i * 7919).toString(16).padStart(6, "0")}`).join("\n");
  const t0 = performance.now();
  check(pasted(many).colours.length === 900, `900 at once (${Math.round(performance.now() - t0)} ms)`);

  // ---- every chart of the program: copied, .gpl, no change
  const dir = path.resolve(process.cwd(), "public/palettes");
  const index = (JSON.parse(readFileSync(path.join(dir, "index.json"), "utf8")) as { charts: { id: string; name: string; brand: string; download?: string }[] }).charts.filter((c) => !c.download);
  let ok = 0;
  for (const c of index) {
    const p = (JSON.parse(readFileSync(path.join(dir, `${c.id}.nsd`), "utf8")) as { presets: Preset[] }).presets[0];
    const own = copied(p);
    const again = copied({ ...own, name: "Mia" });
    const same = JSON.stringify(own.data) === JSON.stringify(p.data) && JSON.stringify(own.license) === JSON.stringify(p.license) && own.author === p.author;
    if (p.id === includedId(c.id) && own.id !== p.id && own.name === "" && own.origin === p.id && again.origin === p.id && same && gplOf(p).split("\n").length === coloursOf(p.data).length * 2 + 5) ok++;
  }
  check(ok === index.length && ok > 70 && readdirSync(dir).length > 0, `${ok} of ${index.length} charts copied: the same colours, author and licence, a name to give, and where it comes from (also a copy of a copy)`);

  // ---- before saving
  const off = registerBasePresets("threadChart", () => [{ type: "threadChart", id: `${BASE_ID}threads.dmc`, rev: 1, name: "DMC", data: {} }]);
  const files = new Map<string, Uint8Array>();
  const disk: PresetStore = {
    list: async () => [...files.keys()].map((name) => ({ name, isDirectory: false })),
    read: async (n) => files.get(n)!,
    write: async (n, b) => void files.set(n, b),
    rename: async (a, b) => { files.set(b, files.get(a)!); files.delete(a); },
    remove: async (n) => void files.delete(n),
  };
  setPresetStore(() => disk);
  const wrong = chart([C("1", "Rosso", "#c4161c"), C("1", "Rosso scuro", "#9a1016"), C("2", "Blu", "#1e3f8a"), C("2", "Blu", "#1e3f8a"), C("", "Ecru", "#ece0c0"), C("5", "", "#555555"), C("", "", "#666666")]);
  const said = (p: Preset, own: Preset[] = [], pal: string[] = [], saved: Preset | null = null) => issuesOf(p, own, pal, saved).map((x) => `${x.level[0]}:${x.text}`);
  const all = said(wrong).join("\n");
  check(all === ["e:Colori senza nome: 2", "w:Colori ripetuti uguali: 1", "w:Codice 1 più volte: Rosso, Rosso scuro", "w:Colori senza codice: 2 (Ecru, #666666)"].join("\n"), `what is wrong, each once\n${all}`);
  check(!said(chart([C("1", "a", "#000000")])).length, "a good chart: nothing to say");
  check(said(chart(list, { name: "dmc" }))[0] === `e:${t("q.save.baseName", { name: "dmc" })}` && said(chart(list), [chart(list)])[0].startsWith("e:") && said(chart(list), [], ["COTONE di casa"])[0].startsWith("w:"), "a name of the program's, of another of mine, of a palette");
  check(said({ ...chart(list), name: "Nuovo" }, [], [], chart(list)).some((x) => x.includes("Cotone di casa")), "renamed after it was saved: it says what keeps the old name");
  check(doubleCodes(list).length === 0 && repeated(coloursOf(wrong.data)).join() === "3" && nameless(coloursOf(wrong.data)).join() === "5,6", "where they are");
  const fixed = withoutRepeated(codesAsNames(wrong.data));
  check(coloursOf(fixed).map((c) => c.name).join() === "Rosso,Rosso scuro,Blu,Ecru,5,#666666" && !checkPreset({ ...wrong, data: fixed }).length, "the two buttons put it right");
  check(checkPreset(wrong).some((f) => f.level === "error") && checkPreset(chart([])).some((f) => f.code === "empty") && checkPreset(chart(list, { data: { threads: list } })).some((f) => f.field === "brand"), "no name, no colour, no brand: it cannot be saved");

  // ---- the work: saved, opened again, nothing lost
  await session.refresh();
  session.start(chart(list, { data: { ...d, series: "40" } }));
  session.changeData((x) => moved(x, 0, 3));
  session.undo();
  check(codes(session.get().draft!.data) === "0147,20,3,-", "Undo of the chart");
  check(await session.save(), "saved");
  await session.refresh(true);
  const back = session.get().mine[0];
  check(files.size === 1 && JSON.stringify(back.data) === JSON.stringify({ ...d, series: "40" }), "read again from the folder: every field as it was");
  check(chartColours(back).map((c) => c.code).join() === "0147,20,3,", "and the chart lists of the program read it");
  session.change((x) => ({ ...x, name: "DMC" }));
  check(!(await session.save()) && session.get().mine[0].name === "Cotone di casa", "a name of the program's is refused, the file stays");
  off();

  // ---- the texts
  check(JSON.stringify(Object.keys(it)) === JSON.stringify(Object.keys(en)) && Object.keys(it).every((k) => k.startsWith("q.t.")), "the same texts in both languages");
  setLanguage("en");
  done("thread creator");
}
void run();
