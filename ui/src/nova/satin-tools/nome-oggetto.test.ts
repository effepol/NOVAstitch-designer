// «Object» in English in the list (prova M6, B11, strada a): an object with no name in the file.
//   no.1 opening writes no name: an object without `name` has an empty name in the design, not «Object»;
//        a named object keeps its name;
//   no.2 a .nsd without names opened and saved (File ▸ Apri, File ▸ Salva, module a) stays without names:
//        no object gains `name`; the named one keeps it (SPEC: name is «may», a writer does not add it);
//   no.3 the name shown (objectName): the object's own name, else its type and number, through t():
//        in Italian and in English; the number is its place in the design (the list's number);
//   no.4 the list (module b's Sequenza), the properties head and the context bar show objectName, never the bare
//        name; no «Object» left as a fallback in docCheck;
//   no.5 the changes in other modules' files are marked.

import { check, done } from "../core/testkit";
import { mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { emptyDoc, useStore } from "../../store";
import { setLanguage } from "../core/i18n";
import { openBytes, saveDocument } from "../../lib/actions";
import { checkDoc } from "../../lib/docCheck";
import { objectName } from "../../lib/objectName";
import { installFormat } from "../format/install";
import type { FileOps } from "../format/atomic";
import type { DesignObject } from "../../types";

setLanguage("it");
const src = path.join(process.cwd(), "src");
const read = (f: string) => readFileSync(path.join(src, f), "utf8");

const sq = (x: number, y: number) => ({ closed: true, nodes: [[x, y], [x + 10, y], [x + 10, y + 10], [x, y + 10]].map((p) => ({ p })) });
const line = (x: number, y: number) => ({ closed: false, nodes: [{ p: [x, y] }, { p: [x + 20, y] }] });
const FILE = {
  version: 1,
  name: "senza nomi",
  hoop: { name: "100 × 100 mm", width: 100, height: 100, shape: "rect" },
  threads: [{ id: "t1", name: "", color: "#1f6fb2", brand: "", code: "" }],
  objects: [
    { id: "a", thread: "t1", paths: [sq(10, 10)], stitch: { type: "fill" } },
    { id: "b", thread: "t1", paths: [line(10, 40), line(10, 44)], stitch: { type: "satin" } },
    { id: "c", thread: "t1", paths: [line(10, 60)], stitch: { type: "running" } },
    { id: "d", name: "Cuore", thread: "t1", paths: [sq(50, 50)], stitch: { type: "fill" } },
  ],
};
const bytes = new TextEncoder().encode(JSON.stringify(FILE, null, 1));

const dir = mkdtempSync(path.join(tmpdir(), "nova-nome-"));
const disk: FileOps = {
  write: async (p, b) => writeFileSync(p, b),
  read: async (p) => readFileSync(p),
  rename: async (a, b) => renameSync(a, b),
  remove: async (p) => rmSync(p, { force: true }),
  list: async (d) => readdirSync(d),
};
(globalThis as unknown as { confirm: () => boolean }).confirm = () => true;
useStore.setState({ toast: (() => {}) as never });

(async () => {
  // ---- no.1
  const c = checkDoc(JSON.parse(JSON.stringify(FILE)), emptyDoc())!;
  check(c.doc.objects.slice(0, 3).every((o) => o.name === ""), `no.1 no name written on opening (${c.doc.objects.map((o) => JSON.stringify(o.name)).join(", ")})`);
  check(c.doc.objects[3].name === "Cuore", "no.1 a named object keeps its name");

  // ---- no.2
  const file = path.join(dir, "senza nomi.nsd");
  writeFileSync(file, bytes);
  const off = installFormat({ fs: disk, askPath: async () => file });
  await openBytes("senza nomi.nsd", file, bytes);
  check(useStore.getState().doc.objects.length === 4, "no.2 the .nsd opens (4 objects)");
  check(await saveDocument(), "no.2 Save works");
  const saved = JSON.parse(readFileSync(file, "utf8")) as { objects: Record<string, unknown>[] };
  check(saved.objects.slice(0, 3).every((o) => !("name" in o)), `no.2 saved, the objects without a name stay without (${saved.objects.map((o) => JSON.stringify(o.name)).join(", ")})`);
  check(saved.objects[3].name === "Cuore", "no.2 saved, the named object keeps its name");
  off();

  // ---- no.3
  const objs = useStore.getState().doc.objects;
  const shown = () => objs.map((o) => objectName(o, objs));
  check(JSON.stringify(shown()) === JSON.stringify(["Riempimento 1", "Colonna satin 2", "Punto dritto 3", "Cuore"]), `no.3 in Italian: type and number (${shown().join(" | ")})`);
  setLanguage("en");
  check(JSON.stringify(shown()) === JSON.stringify(["Fill 1", "Satin column 2", "Stroke 3", "Cuore"]), `no.3 in English (${shown().join(" | ")})`);
  setLanguage("it");
  check(!shown().some((n) => /Object/.test(n)), "no.3 no «Object» in Italian");
  const odd = { ...objs[0], id: "z", stitch: { type: "layered3d" } } as unknown as DesignObject;
  check(objectName(odd, [...objs, odd]) === "Oggetto 5", `no.3 a type with no word of its own: «Oggetto 5» (${objectName(odd, [...objs, odd])})`);
  check(objectName(objs[1]) === "Colonna satin", `no.3 without the design: the type alone (${objectName(objs[1])})`);

  // ---- no.4
  const seq = read("nova/sequence/SequencePanel.tsx");
  check(/objectName\(r\.first, /.test(seq) && !/: r\.first\.name;/.test(seq), "no.4 module b's list row shows objectName");
  const dock = read("components/Dock.tsx");
  check(/<span className="grow">\{objectName\(o, doc\.objects\)\}<\/span>/.test(dock), "no.4 the properties head shows objectName");
  const bars = read("components/Bars.tsx");
  check(/<span>\{objectName\(o, doc\.objects\)\}<\/span>/.test(bars), "no.4 the context bar shows objectName");
  check(!/"Object"/.test(read("lib/docCheck.ts")), "no.4 no «Object» fallback in docCheck");

  // ---- no.5
  for (const f of ["lib/docCheck.ts", "lib/objectName.ts", "nova/format/serialize.ts", "nova/sequence/SequencePanel.tsx", "components/Dock.tsx", "components/Bars.tsx"])
    check(/NOVAstitch \(module m, B11\)/.test(read(f)), `no.5 ${f} is marked`);

  rmSync(dir, { recursive: true, force: true });
  done("nome-oggetto");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
