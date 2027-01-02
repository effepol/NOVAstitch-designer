// Module q: presets installed by opening their file: what is asked in each
// case, what is written on a real disk (a temporary folder), the charts in the
// chart list, and the designs that open as before.

import { check, done } from "../core/testkit";
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { openDroppedFiles } from "../../lib/actions";
import { chartMeta, loadChart, removeInstalledChart } from "../../lib/threads";
import { emptyDoc, useStore } from "../../store";
import { setLanguage } from "../core/i18n";
import { registerProjectFormat, takeOtherFiles } from "../core/project";
import { readProject } from "../format/read";
import { followMine } from "../preset-creator/mine";
import { presetFolder, registerBasePresets, setPresetStore } from "../preset-creator/store";
import type { PresetStore } from "../preset-files/folder";
import type { Data, Preset } from "../preset-files/types";
import { docBytes, presetDoc } from "../preset-files/write";
import { install as start, setAsk } from "./install";
import { changesOf, isPresetBytes, planInstall, wrongName, type Has, type Plan, type Row } from "./plan";
import { InstallWindow, type Done } from "./Window";
import { tempDir } from "../../../scripts/temp-dir.mjs";

const U = (n: number) => `3f0c2a4e-0000-4000-8000-${String(n).padStart(12, "0")}`;
const hoop = (n: number, name: string, width = 200, more: Data = {}): Preset => ({ type: "hoop", id: U(n), rev: 1, name, data: { name, width, height: 140 }, ...more }) as Preset;
const chart = (n: number, name: string, color = "#c00000", more: Data = {}): Preset => ({ type: "threadChart", id: U(n), rev: 1, name, data: { brand: "Marca", threads: [{ name: "Rosso", color, code: "0012" }, { name: "Blu", color: "#0000c0" }] }, ...more }) as Preset;
const file = (name: string, presets: unknown[], more: Data = {}) => ({ name, bytes: docBytes({ ...presetDoc([]), name: "Preset: prova", presets, ...more }) });
const raw = (name: string, text: string) => ({ name, bytes: new TextEncoder().encode(text) });

async function run() {
  setLanguage("it");
  const base = [{ ...hoop(900, "Base", 100), id: "app.novastitch.designer.hoop.base", names: { en: "Base one" } }];
  const own = [hoop(1, "Mio"), hoop(2, "Altro mio", 300, { rev: 4 })];
  const has: Has = { base, own };
  const plan = (...ps: unknown[]) => planInstall([file("a.nsd", ps)], has).rows;
  const one = (p: unknown) => plan(p)[0];

  // ---- what the file is
  const design = raw("d.nsd", JSON.stringify({ ...emptyDoc(), presets: [hoop(1, "A")] }));
  check(isPresetBytes(file("a.NSD", [hoop(1, "A")])) && !isPresetBytes(design) && !isPresetBytes({ ...file("a.svg", []), name: "a.svg" }), "presets are known by their content, a design with copies in it is a design");
  check(isPresetBytes(raw("r.nsd", '{"version":1,"content":"presets","presets":[')) && !isPresetBytes(raw("r.nsd", "{")), "a damaged file of presets is still one");
  check(!isPresetBytes(raw("d.nsd", JSON.stringify({ ...emptyDoc(), nova: { x: { content: "presets" } } }))), "those words deeper in a design do not count");

  // ---- the cases
  const kinds = plan(hoop(3, "Nuovo", 9), hoop(1, "Mio"), hoop(2, "Altro mio", 301, { rev: 5 }), hoop(4, "Uguale"), { ...base[0], data: { ...base[0].data, width: 101 } }, { ...hoop(5, "X"), type: "com.example.sequins" }, hoop(6, "Rotto", -1), { ...hoop(7, "O"), type: "optimizer", data: {} });
  check(kinds.map((r) => `${r.kind}${r.on ? "+" : ""}`).join() === "new+,same,version+,copy,base+,no,no,no" && one(base[0]).kind === "same", `each case: ${kinds.map((r) => r.kind)}`);
  check(kinds.slice(5).every((r) => !!r.why), `why not: ${kinds.slice(5).map((r) => r.why).join(" | ")}`);
  check(kinds[4].name === "Base (copia)" && changesOf([kinds[4]], has)[0].preset.id !== base[0].id && changesOf([kinds[4]], has)[0].preset.origin === base[0].id, "a base preset with other values: one's own, with another name and id");
  check(!one(hoop(2, "Altro mio", 301, { rev: 3 })).on, "an older version than mine: mine is kept unless one says so");
  const taken = one(hoop(8, " MIO ", 77));
  check(taken.on && taken.name === " MIO  (copia)" && changesOf([taken], has)[0].preset.data.name === "MIO  (copia)" && !changesOf([taken], has)[0].instead, "a name of mine: another name is ready");
  const over = changesOf([{ ...taken, replace: true }], has)[0];
  check(over.instead === U(1) && over.preset.name === " MIO " && wrongName(...((r: Row): [Row, Row[], Has] => [r, [r], has])({ ...taken, replace: true })) === null, "or it takes the place of mine");
  const bn = one(hoop(8, "base ONE", 77, { names: { de: "B" } }));
  check(bn.name === "base ONE (copia)" && changesOf([bn], has)[0].preset.names === undefined && changesOf([{ ...bn, replace: true }], has)[0].instead === undefined, "the name of a base preset: only another name");
  check(!!wrongName({ ...bn, name: "Base" }, [bn], has) && !!wrongName({ ...bn, name: " " }, [bn], has) && !!wrongName({ ...bn, name: "Mio" }, [bn], has), "a name taken or missing is said");
  const [x, y] = plan(hoop(10, "Due", 1), hoop(11, "due", 2));
  check(!!wrongName(x, [x, y], has) && wrongName(x, [x, { ...y, on: false }], has) === null, "two chosen with the same name: said");
  const many = planInstall([file("1.nsd", [hoop(20, "A", 1), hoop(21, "B", 2)]), file("2.nsd", [hoop(20, "A", 1), hoop(21, "B", 3), null]), raw("3.nsd", '{"content":"presets"')], has);
  check(many.rows.map((r) => r.kind).join() === "new,new,no" && many.problems.length === 2, `more files, one list; the damaged ones said: ${many.problems.join(" | ")}`);

  // ---- the window
  const folderDir = tempDir("nova-q-install-");
  const at = (n: string) => path.join(folderDir, n);
  const store: PresetStore = {
    list: async () => (existsSync(folderDir) ? readdirSync(folderDir, { withFileTypes: true }).map((e) => ({ name: e.name, isDirectory: e.isDirectory() })) : []),
    read: async (n) => {
      reads++;
      return new Uint8Array(readFileSync(at(n)));
    },
    write: async (n, b) => {
      if (/Pieno/.test(n)) throw new Error("disco pieno");
      mkdirSync(folderDir, { recursive: true });
      writeFileSync(at(n), b);
    },
    rename: async (a, b) => renameSync(at(a), at(b)),
    remove: async (n) => rmSync(at(n)),
  };
  let reads = 0;
  setPresetStore(() => store);
  registerBasePresets("hoop", () => base);
  await followMine();
  const folder = await presetFolder();
  const html = (p: Plan) => renderToStaticMarkup(createElement(InstallWindow, { plan: p, has, folder, onDone: () => {} }));
  const shown = html({ rows: plan(chart(30, "Filati di prova", "#c00000", { author: "Chi", license: { text: "Solo uso interno" } }), hoop(2, "Altro mio", 301, { rev: 5 }), taken.preset), problems: ["b.nsd: rotto"] });
  check(["Colori nella tabella: 2", "Autore: Chi", "Licenza: Solo uso interno", "Nessuna licenza indicata", "301 × 140 mm", "Aggiorna", "Tieni la mia", "Sostituisci il mio", "b.nsd: rotto", "Scelti 3 di 3"].every((s) => shown.includes(s)), "the window: what, how many, whose, which licence, the choices");
  const nothing = html({ rows: plan(hoop(1, "Mio")), problems: [] });
  check(nothing.includes("già, identico") && nothing.includes("Chiudi") && !nothing.includes("data-q-install"), "there already: said, nothing to install");

  // ---- opened as a file
  const said: string[] = [];
  useStore.setState({ toast: (m: string) => void said.push(m) });
  const off = [registerProjectFormat({ module: "a", extensions: ["nsd"], filterName: () => "", read: readProject, save: async () => null })];
  const drop = (...fs: { name: string; bytes: Uint8Array }[]) => openDroppedFiles(fs.map((f) => new File([f.bytes as BlobPart], f.name)));
  const doc0 = useStore.getState().doc;
  await drop(file("prima.nsd", [hoop(1, "A")]));
  check(said.length === 1 && /non un disegno/.test(said[0]), "without this module: refused, as before");
  off.push(start());
  let asked = 0;
  const answer = (choose: (rows: Row[]) => Row[]) =>
    setAsk(async (p, h, f): Promise<Done> => {
      asked++;
      const rows = choose(p.rows);
      return rows.length ? f.installAll(changesOf(rows, h)) : null;
    });
  answer((r) => r);
  said.length = 0;
  await drop(file("a.nsd", [hoop(1, "Mio")]), file("b.nsd", [chart(30, "Filati di prova"), hoop(3, "Terzo", 50)]));
  check(asked === 1 && said.join() === "Preset installati: 3." && readdirSync(folderDir).length === 3, `two files, one question, a file each: ${readdirSync(folderDir)}`);
  check(useStore.getState().doc === doc0, "the open design does not change");
  const id = `preset/${U(30)}`;
  check(chartMeta(id)?.name === "Filati di prova" && chartMeta(id)?.source === "custom" && chartMeta(id)?.count === 2, "the chart is in the list, among the installed");
  const colours = await loadChart(id);
  check(colours.map((c) => [c.name, c.code, c.color, c.brand].join("/")).join() === "Rosso/0012/#c00000/Filati di prova,Blu//#0000c0/Filati di prova", "with its colours, as the program's charts");
  await drop(file("b.nsd", [chart(30, "Filati di prova", "#d00000", { rev: 2 })]));
  check((await loadChart(id))[0].color === "#d00000" && folder.get(U(30))?.rev === 2 && readdirSync(folderDir).length === 3, "updated: the same file, the new colours, the file's revision");
  answer((r) => r.map((x) => ({ ...x, replace: true })));
  await drop(file("c.nsd", [hoop(40, "Mio", 41)]));
  check(!folder.get(U(1)) && folder.get(U(40))?.data.width === 41 && folder.list("hoop").length === 2, "in the place of mine: the old one goes");
  answer(() => []);
  said.length = 0;
  await drop(file("c.nsd", [hoop(41, "Annullato", 41)]));
  check(!folder.get(U(41)) && !said.length, "cancelled: nothing written, nothing said");
  answer((r) => r);
  await drop(file("c.nsd", [hoop(42, "Pieno", 42), hoop(43, "Buono", 43)]));
  check(!!folder.get(U(43)) && !folder.get(U(42)) && said.length === 2 && /disco pieno/.test(said[0]), `one fails, the others go in: ${said.join(" | ")}`);
  said.length = 0;
  await drop(raw("rotto.nsd", '{"content":"presets",'));
  check(said.length === 1 && /rotto\.nsd/.test(said[0]), `damaged: ${said[0]}`);
  const both = [file("p.nsd", [hoop(44, "Insieme", 44)]), raw("d.nsd", JSON.stringify(emptyDoc()))];
  check((await takeOtherFiles(both)).map((f) => f.name).join() === "d.nsd" && !!folder.get(U(44)), "presets and a design together: the design is left to open");

  // ---- many at once: the folder read again once, not once a file
  answer((r) => r);
  reads = 0;
  const there = readdirSync(folderDir).length;
  await drop(...Array.from({ length: 164 }, (_, i) => file(`t${i}.nsd`, [chart(1000 + i, `Tabella ${i}`, `#${String(100000 + i)}`)])));
  check(folder.list("threadChart").length === 165 && reads <= 2 * 164 + there, `164 charts together: ${reads} files read (written ones are read back)`);

  // ---- taken away
  removeInstalledChart(id);
  for (let i = 0; i < 200 && chartMeta(id); i++) await new Promise((r) => setTimeout(r, 5));
  check(!chartMeta(id) && !folder.get(U(30)), "removed from the list: its file goes too");
  off.forEach((f) => f());
}

run().then(() => done("installing presets"));
