// B137 (rev 2935; the human decision-maker's rule of 10/12, rev 2034): an optimized design is locked whole. One rule,
// in the store and in the commands, whoever asks (canvas, keys, panels, menus, commands, Assisted mode, bridge).
//   ob.1 moved with the arrows, deleted, a value changed, the colour or weight of its thread, a command (0.transform): not done, the notice with
//        «De-ottimizza» and «Chiudi»; no undo step; the command gives «optimized» to whoever asked
//   ob.2 still allowed: select, show and hide, Undo, a new object (free: it moves), a copy (born free: it moves)
//   ob.3 after «De-ottimizza» (the record changes) everything is free again; each object's own padlock as it was
//   ob.5 B140 (rev 2939): a copy of pieces of Ottimizza is the design before: the column whole, no visit, no passage
//   ob.4 «Esporta per tessuti» works on a copy: applyPreset on it is not stopped (0 on #685)
//   ob.6 B274: the design's settings that change the stitches are held (fabric, machine, options); the others are free;
//        writing the value already in force is not a change
import { check, done } from "./testkit";
import type { DesignObject, StitchDocument } from "../../types";
import { emptyDoc, useStore } from "../../store";
import { satin } from "../font-creator/fontkit";
import { nudge } from "../../lib/actions";
import { copySelection, pasteClipboard } from "../../lib/arrange";
import { CommandError, runCommand } from "./commands";
import { registerSequenceCommands } from "../sequence/commands";
import { installFilumCommands } from "./filumCommands";
import { setOrderLockedOpener } from "./orderLocked";
import { changesHeld as changesHeldOf, editable, optimizedHeld } from "./optimizedLock";
import { setLanguage } from "./i18n";
import fs from "node:fs";
import path from "node:path";
import { applyPreset } from "../presets/apply";
import { loadPresets } from "../presets/preset";

setLanguage("it");
registerSequenceCommands();
installFilumCommands();
let notices = 0;
setOrderLockedOpener(async () => {
  notices++;
  return false;
});
const tick = () => new Promise((r) => setTimeout(r, 0));
const st = () => useStore.getState();
const T = { id: "k1", name: "Rosso", color: "#cc0000", brand: "", code: "" };
const objects: DesignObject[] = [satin("A", 0, 0, 10, 0, 2), satin("B", 10, 0, 10, 10, 2), { ...satin("C", 0, 0, 0, 10, 2), locked: true }].map((o) => ({ ...o, thread: "k1" }));
const opt = {
  ...emptyDoc(),
  threads: [T],
  objects,
  nova: { ...(emptyDoc().nova ?? { schemaVersion: 1 }), optimizations: [{ id: "r-1", level: "design", objectIds: ["A", "B", "C"], algorithm: "r/A", params: {}, status: "optimized" }] },
} as unknown as StitchDocument;
const open = (d: StitchDocument, sel: string[]) => useStore.setState({ doc: d, selection: sel, past: [], future: [] });

void (async () => {
  check([...optimizedHeld(opt)].sort().join() === "A,B,C", "ob.0 the pieces of a live entry are held");

  // ob.1
  open(opt, ["A", "B"]);
  nudge(5, 0);
  await tick();
  check(st().doc === opt && st().past.length === 0 && notices === 1, `ob.1 the arrows: not moved, no undo step, the notice (${notices})`);
  st().deleteSelection();
  await tick();
  check(st().doc.objects.length === 3, "ob.1 «Elimina»: nothing deleted");
  st().updateObject("A", { thread: "k2" });
  check(st().doc === opt, "ob.1 a value changed in a panel: not done");
  const thread = (patch: object, id = "k1") => st().commit((d) => ({ ...d, threads: d.threads.map((x) => (x.id === id ? { ...x, ...patch } : x)) }));
  thread({ color: "#00aa00" });
  thread({ weight: 60 });
  check(st().doc === opt, "ob.1 the colour or the weight of its thread: not done (0 on #710)");
  thread({ name: "Rosso vivo" });
  check(st().doc.threads[0].name === "Rosso vivo", "ob.1 …its thread's name: free");
  st().undo();
  st().commit((d) => ({ ...d, threads: [...d.threads, { id: "k2", name: "Blu", color: "#0000cc", brand: "", code: "" }] }));
  thread({ color: "#0000ff" }, "k2");
  check(st().doc.threads.find((x) => x.id === "k2")?.color === "#0000ff", "ob.1 …a thread no held object uses: free");
  open(opt, ["A", "B"]);
  let err: unknown = null;
  try {
    runCommand("0.transform", { ids: ["A"], move: [5, 5] });
  } catch (e) {
    err = e;
  }
  check(err instanceof CommandError && err.code === "optimized" && st().doc === opt, "ob.1 0.transform: «optimized» for whoever asked, nothing changed");

  // ob.2
  runCommand("b.setVisible", { ids: ["B"], visible: false });
  check(st().doc.objects.find((o) => o.id === "B")!.visible === false, "ob.2 hide: allowed");
  st().undo();
  check(st().doc === opt, "ob.2 Undo: allowed");
  st().addObjects([{ ...satin("N", 30, 0, 40, 0, 2), thread: "k1" }]);
  open(st().doc, ["N"]);
  const xN = () => st().doc.objects.find((o) => o.id === "N")!.paths[0].nodes[0].p[0];
  const x0 = xN();
  nudge(5, 0);
  check(Math.abs(xN() - x0 - 5) < 1e-9, `ob.2 a new object: it moves (${x0} → ${xN()})`);
  open(opt, ["A"]);
  st().duplicateSelection();
  const copy = st().doc.objects.find((o) => !["A", "B", "C"].includes(o.id));
  check(!!copy && editable(st().doc, copy), "ob.2 a copy: born free");
  const before = JSON.stringify(st().doc.objects.find((o) => o.id === copy?.id)?.paths);
  nudge(3, 0);
  check(JSON.stringify(st().doc.objects.find((o) => o.id === copy?.id)?.paths) !== before, "ob.2 the copy moves");

  // ob.3
  const de = { ...opt, nova: { ...opt.nova, optimizations: [] } } as unknown as StitchDocument;
  open(opt, ["A"]);
  st().setDoc(de);
  check(!!st().doc.nova && !(st().doc.nova as { optimizations?: unknown[] }).optimizations?.length, "ob.3 «De-ottimizza» (the record changes): done");
  open(st().doc, ["A", "C"]);
  nudge(5, 0);
  const a = st().doc.objects.find((o) => o.id === "A")!, c = st().doc.objects.find((o) => o.id === "C")!;
  check(a !== objects[0] && c.locked === true && JSON.stringify(c.paths) === JSON.stringify(objects[2].paths), "ob.3 free again; the padlock of each object as it was");

  // ob.4
  const dir = path.join(process.cwd(), "src", "nova", "presets", "fabric");
  const { presets } = loadPresets(Object.fromEntries(fs.readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => [`./fabric/${f}`, fs.readFileSync(path.join(dir, f), "utf8")])));
  const spugna = presets.find((p) => p.id === "spugna")!;
  const out = applyPreset(opt, spugna).doc;
  check(JSON.stringify(out.objects.map((o) => o.stitch)) !== JSON.stringify(opt.objects.map((o) => o.stitch)), "ob.4 applyPreset on a copy of an optimized design: the values change");
  // ob.6
  {
    const settings = (fn: (d: StitchDocument) => StitchDocument) => {
      open(opt, []);
      st().commit(fn);
      return st().doc !== opt;
    };
    const m = (p: object) => (d: StitchDocument) => ({ ...d, machine: { ...d.machine, ...p } });
    const o = (p: object) => (d: StitchDocument) => ({ ...d, options: { ...d.options!, ...p } });
    check(!settings((d) => ({ ...d, fabric: "fleece" as StitchDocument["fabric"] })) && !settings((d) => ({ ...d, nova: { ...d.nova!, fabricPreset: { id: "spugna", rev: 1 } } })), "ob.6 the fabric, its preset: not done");
    check(![{ trimDistance: 12 }, { sewThrough: 4 }, { cutter: "none" }, { lockStart: "star" }, { ties: !opt.machine.ties }].some((p) => settings(m(p))), "ob.6 the machine's trims, straight sewing, cutter, locks: not done");
    check(![{ threadWeight: 60 }, { basting: "box" }, { knockdown: true }].some((p) => settings(o(p))), "ob.6 thread weight, basting, knockdown: not done");
    check([m({ spm: 900 }), m({ trimSeconds: 9 }), o({ origin: [1, 1] }), (d: StitchDocument) => ({ ...d, name: "Anna" }), (d: StitchDocument) => ({ ...d, hoop: { ...d.hoop, width: 140 } })].every(settings), "ob.6 speed, seconds, origin, name, hoop: free");
    check(settings(m({ sewThrough: 3, cutOver: 5, lockScale: 100 })) && changesHeldOf(opt, m({ sewThrough: 3, cutOver: 5, lockScale: 100 })(opt)) === false, "ob.6 the value already in force written (3 mm, absent before): not a change");
  }
  // ob.5
  {
    const A = { ...satin("A", 0, 0, 20, 0, 2), thread: "k1" };
    const half = (id: string, x0: number, x1: number): DesignObject => ({ ...satin(id, x0, 0, x1, 0, 2), thread: "k1", visitOf: "A" }) as DesignObject;
    const pass = { ...satin("A-rp1", 10, 0, 10, 5, 0.5), thread: "k1" };
    const B = { ...satin("B", 10, 0, 10, 10, 2), thread: "k1" };
    const two = {
      ...opt,
      objects: [half("A-v1", 0, 10), pass, B, half("A-v2", 10, 20)],
      nova: { ...opt.nova, optimizations: [{ id: "r-1", level: "design", objectIds: ["A-v1", "A-rp1", "B", "A-v2"], algorithm: "r/A", params: {}, status: "optimized", before: { objects: [A, B] } }] },
    } as unknown as StitchDocument;
    const fresh = (d: StitchDocument) => d.objects.filter((o) => !two.objects.some((x) => x.id === o.id));
    const shape = (o: DesignObject) => JSON.stringify(o.paths);
    open(two, ["A-v1", "A-rp1"]);
    st().duplicateSelection();
    const c = fresh(st().doc);
    check(c.length === 1 && !(c[0] as { visitOf?: string }).visitOf && editable(st().doc, c[0]) && JSON.stringify(c[0].paths[0].nodes.map((n) => n.p)) === JSON.stringify(A.paths[0].nodes.map((n) => [n.p[0] + 5, n.p[1] + 5])), `ob.5 Duplica a visit and a passage: one copy, the column A whole, free (${c.length})`);
    open(two, ["A-rp1"]);
    st().duplicateSelection();
    check(st().doc === two && st().past.length === 0 && st().selection.join() === "A-rp1", "ob.5 Duplica a passage alone: nothing to copy, nothing done, the selection kept");
    open(two, ["A-v1", "A-v2", "B"]);
    copySelection();
    pasteClipboard(true);
    const p = fresh(st().doc);
    check(p.length === 2 && p.map(shape).sort().join() === [A, B].map(shape).sort().join(), `ob.5 copy and paste: A whole and B (${p.length})`);
  }
  done("Un disegno ottimizzato è tutto bloccato (B137)");
})();
