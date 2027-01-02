// B14 (decision rev 2385), on top of B11: opening adds nothing to the design that the file did not have.
//   ca.1 a .nsd whose objects lack visible / locked / name, opened and saved (File ▸ Apri, File ▸ Salva, module a):
//        every object's fields are the same, byte for byte; an object that had them keeps them as they were;
//   ca.2 in the design an absent visible reads visible (true) and an absent locked reads not locked (false):
//        the parts of the app that read them see no change;
//   ca.3 written when the person changes them: hidden → visible: false, locked → locked: true; shown again → as
//        the file had it (absent);
//   ca.4 the names made from an object's name (parts, copies, contours, passages…) of an object with no name stay
//        without a name (derivedName): the list shows them by type and number (B11), nothing is written;
//   ca.5 the changes in other modules' files are marked;
//   ca.6 a design that comes back from a worker (Ottimizza, the brother: a structured copy, which
//        drops what the object remembers) gets it back by id (keepAbsent; a visit by its visitOf): opened without
//        visible / locked → through the worker → saved → neither written (0's review of #516). The thread list
//        takes only the threads from the engine and keeps the design's own objects: nothing to do there.

import { check, done } from "../core/testkit";
import { mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { useStore } from "../../store";
import { setLanguage } from "../core/i18n";
import { openBytes, saveDocument } from "../../lib/actions";
import { derivedName } from "../../lib/objectName";
import { keepAbsent } from "../../lib/docCheck";
import { installFormat } from "../format/install";
import type { FileOps } from "../format/atomic";

setLanguage("it");
const src = path.join(process.cwd(), "src");
const read = (f: string) => readFileSync(path.join(src, f), "utf8");

const sq = (x: number, y: number) => ({ closed: true, nodes: [[x, y], [x + 10, y], [x + 10, y + 10], [x, y + 10]].map((p) => ({ p })) });
const line = (x: number, y: number) => ({ closed: false, nodes: [{ p: [x, y] }, { p: [x + 20, y] }] });
const FILE = {
  version: 1,
  name: "campi assenti",
  hoop: { name: "100 × 100 mm", width: 100, height: 100, shape: "rect" },
  threads: [{ id: "t1", name: "", color: "#1f6fb2", brand: "", code: "" }],
  objects: [
    { id: "a", thread: "t1", paths: [sq(10, 10)], stitch: { type: "fill" } },
    { id: "b", name: "B", visible: true, locked: false, thread: "t1", paths: [line(10, 40), line(10, 44)], stitch: { type: "satin" } },
    { id: "c", thread: "t1", paths: [line(10, 60)], stitch: { type: "running" } },
    { id: "d", name: "Nascosto", visible: false, locked: true, thread: "t1", paths: [sq(50, 50)], stitch: { type: "fill" } },
  ],
  nova: { schemaVersion: 1 },
};
const bytes = new TextEncoder().encode(JSON.stringify(FILE, null, 1));

const dir = mkdtempSync(path.join(tmpdir(), "nova-campi-"));
const disk: FileOps = {
  write: async (p, b) => writeFileSync(p, b),
  read: async (p) => readFileSync(p),
  rename: async (a, b) => renameSync(a, b),
  remove: async (p) => rmSync(p, { force: true }),
  list: async (d) => readdirSync(d),
};
(globalThis as unknown as { confirm: () => boolean }).confirm = () => true;
useStore.setState({ toast: (() => {}) as never });
const file = path.join(dir, "campi assenti.nsd");
const savedObjects = () => (JSON.parse(readFileSync(file, "utf8")) as { objects: Record<string, unknown>[] }).objects;
const same = (i: number) => JSON.stringify(savedObjects()[i]) === JSON.stringify(FILE.objects[i]);

(async () => {
  writeFileSync(file, bytes);
  const off = installFormat({ fs: disk, askPath: async () => file });
  await openBytes("campi assenti.nsd", file, bytes);

  // ---- ca.2
  const objs = useStore.getState().doc.objects;
  check(objs.length === 4, "ca.2 the .nsd opens (4 objects)");
  check(objs[0].visible === true && objs[0].locked === false && objs[2].visible === true && objs[2].locked === false, "ca.2 absent visible / locked read visible and not locked");
  check(objs[3].visible === false && objs[3].locked === true, "ca.2 the file's own values stay");

  // ---- ca.1
  check(await saveDocument(), "ca.1 Save works");
  for (let i = 0; i < 4; i++) check(same(i), `ca.1 object ${FILE.objects[i].id} saved as it was in the file (${JSON.stringify(savedObjects()[i]).slice(0, 160)})`);

  // ---- ca.3
  const s = useStore.getState();
  s.updateObject("a", { visible: false });
  s.updateObject("c", { locked: true });
  check(await saveDocument(), "ca.3 Save works");
  check(savedObjects()[0].visible === false && !("locked" in savedObjects()[0]), `ca.3 hidden by the person: visible: false written, locked still absent (${JSON.stringify(savedObjects()[0]).slice(0, 120)})`);
  check(savedObjects()[2].locked === true && !("visible" in savedObjects()[2]), "ca.3 locked by the person: locked: true written");
  s.updateObject("a", { visible: true });
  s.updateObject("c", { locked: false });
  check(await saveDocument(), "ca.3 Save works");
  check(same(0) && same(2), "ca.3 shown and unlocked again: as the file had them (absent)");
  // ---- ca.6
  const opened = useStore.getState().doc;
  const back = structuredClone(opened); // what a worker sends back
  const visit = { ...structuredClone(opened.objects[2]), id: "c-v1", visitOf: "c" };
  back.objects = [back.objects[3], back.objects[2], back.objects[1], back.objects[0], visit];
  useStore.getState().setDoc(keepAbsent(opened, back));
  check(await saveDocument(), "ca.6 Save works");
  const after = savedObjects();
  const byId = (id: string) => after.find((o) => o.id === id)!;
  check(["a", "c", "c-v1"].every((id) => !("visible" in byId(id)) && !("locked" in byId(id))), `ca.6 through the worker: still not written (${["a", "c", "c-v1"].map((id) => Object.keys(byId(id)).join("+")).join(" | ")})`);
  check(byId("b").visible === true && byId("b").locked === false && byId("d").visible === false, "ca.6 the fields the file had stay written");
  for (const [f, n] of [["nova/optimizer/stradaAClient.ts", 1], ["nova/satin-tools/fratelloWatch.ts", 1]] as const)
    check((read(f).match(/keepAbsent\(/g) ?? []).length >= n, `ca.6 ${f}: what the worker sends back goes through keepAbsent`);
  off();

  // ---- ca.4
  check(derivedName("", "x a") === "" && derivedName("Cuore", "Cuore a") === "Cuore a", "ca.4 derivedName: no name stays no name, a name gives the derived name");
  // how many calls: convertActions names its objects in derived() (one call for its 5 names) and the parts left
  // unconverted; forme.ts in partName (its 4 parts)
  const sites: [string, number][] = [
    ["components/TestSwatches.tsx", 1], ["components/RebuildShapes.tsx", 1], ["store.ts", 1],
    ["lib/cut.ts", 5], ["lib/pathOps.ts", 1], ["lib/ramp.ts", 1], ["lib/multicolorSatin.ts", 1], ["lib/shapeBuilder.ts", 1], ["lib/convertActions.ts", 2],
    ["nova/edit/patch.ts", 1], ["nova/optimizer/gruppo.ts", 2], ["nova/optimizer/doc.ts", 1], ["nova/optimizer/postman.ts", 2],
    ["nova/satin-tools/split.ts", 3], ["nova/satin-tools/parts.ts", 1], ["nova/satin-tools/forme.ts", 1],
  ];
  for (const [f, n] of sites) {
    const text = read(f);
    const got = (text.match(/derivedName\(/g) ?? []).length;
    check(got >= n, `ca.4 ${f}: the names made from an object's name go through derivedName (${got} of ${n})`);
  }

  // ---- ca.5
  for (const f of ["lib/docCheck.ts", "nova/format/serialize.ts", "nova/optimizer/stradaAClient.ts", ...sites.map(([f]) => f).filter((f) => !f.startsWith("nova/satin-tools/"))])
    check(/NOVAstitch \(module m, B14\)/.test(read(f)), `ca.5 ${f} is marked`);

  rmSync(dir, { recursive: true, force: true });
  done("campi-assenti");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
