// Module m, B106–B109, B116: «Esporta per tessuti», the rules of the human decision-maker (kept, rule 2 of rev 2824):
// fe.1 the open design never changes; fe.2 box off: the preset and the saving only, order and passages as in the open
// design (Ottimizza not run); box on: Ottimizza on every fabric; fe.3 a value changed by hand in an object stays;
// fe.4 «Interrompi» keeps the files already written; fe.5 the names `<design>-<fabric>.<ext>`, every format;
// fe.7 an optimized design (locked whole, B137/B274) starts too, box on and off.

import { check, done } from "../core/testkit";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import type { StitchDocument } from "../../types";
import { loadPresets } from "../presets/preset";
import { runFabricExport, plannedFiles, filesThere, optimizeRefusal, type FabricExportIo } from "./run";
import lettere from "../satin-tools/fratello-lettere.json";

const dir = path.join(process.cwd(), "src", "nova", "presets", "fabric");
const { presets } = loadPresets(Object.fromEntries(readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => [`./fabric/${f}`, readFileSync(path.join(dir, f), "utf8")])));
const k = (lettere as unknown as Record<string, StitchDocument>)["07-lettera-k"];
// one satin of the «k» with its pull compensation (a value the presets set) changed by hand (nova.edited)
const first = k.objects.find((o) => o.stitch.type === "satin")!.id;
const hand = { ...k, name: "Logo Hotel", objects: k.objects.map((o) => (o.id === first ? { ...o, stitch: { ...o.stitch, pullComp: 0.77 }, nova: { ...o.nova, edited: ["stitch.pullComp"] } } : o)) } as StitchDocument;
const pull = (d: StitchDocument, id: string) => (d.objects.find((o) => o.id === id)!.stitch as { pullComp: number }).pullComp;
const frozen = JSON.stringify(hand);

const io = (log: string[], stopAfter?: { n: number; ctl: AbortController }): FabricExportIo => {
  const written = new Map<string, StitchDocument>();
  const base: FabricExportIo = {
    presets: () => presets,
    // a stand-in for strada A: the order turned round, so that it shows when it runs
    optimize: async (d) => (log.push("optimize"), { ...d, objects: [...d.objects].reverse() }),
    bytes: async (d) => new TextEncoder().encode(JSON.stringify(d)),
    count: async (d) => ({ stitches: d.objects.length * 100, trims: 1 }),
    write: async (p, b) => {
      written.set(p, JSON.parse(new TextDecoder().decode(b)));
      log.push(`write ${p}`);
      if (stopAfter && written.size >= stopAfter.n) stopAfter.ctl.abort();
    },
    exists: async (p) => p.endsWith("logo-hotel-cotone.dst"),
    lang: () => "it",
  };
  return Object.assign(base, { written });
};

void (async () => {
  const choice = { fabrics: ["cotone", "spugna", "pique"], formats: ["dst", "pes"], optimize: false, folder: "/tmp/ricami" };
  // fe.5
  const names = plannedFiles(hand.name, choice, io([])).map((f) => f.file);
  check(names.join(" ") === "logo-hotel-cotone.dst logo-hotel-cotone.pes logo-hotel-spugna.dst logo-hotel-spugna.pes logo-hotel-pique-polo.dst logo-hotel-pique-polo.pes", `fe.5 the names: ${names.join(" ")}`);
  check((await filesThere(hand.name, choice, io([]))).join() === "logo-hotel-cotone.dst", "fe.5 a file already there is found (one question for all)");

  // fe.2 box off
  const log: string[] = [];
  const off = io(log) as FabricExportIo & { written: Map<string, StitchDocument> };
  const r = await runFabricExport(hand, choice, off, new AbortController().signal);
  check(!r.stopped && r.rows.length === 3 && r.rows.every((x) => x.files.length === 2 && !x.error), `fe.2 box off: 3 fabrics, 2 files each (${r.rows.map((x) => x.files.length).join(",")})`);
  check(!log.includes("optimize"), "fe.2 box off: Ottimizza not run");
  const cotone = off.written.get("/tmp/ricami/logo-hotel-cotone.dst")!;
  check(cotone.objects.map((o) => o.id).join() === hand.objects.map((o) => o.id).join(), "fe.2 box off: the order and passages as in the open design");
  check(cotone.nova?.fabricPreset?.id === "cotone" && off.written.get("/tmp/ricami/logo-hotel-spugna.pes")!.nova?.fabricPreset?.id === "spugna", "fe.2 every file with its own fabric's preset");
  // fe.3
  const spugna = off.written.get("/tmp/ricami/logo-hotel-spugna.dst")!;
  check(pull(spugna, first) === 0.77, `fe.3 the pull compensation changed by hand stays (${pull(spugna, first)})`);
  // fe.1
  check(JSON.stringify(hand) === frozen, "fe.1 the open design has not changed");

  // box on
  const log2: string[] = [];
  const on = io(log2) as FabricExportIo & { written: Map<string, StitchDocument> };
  await runFabricExport(hand, { ...choice, optimize: true }, on, new AbortController().signal);
  check(log2.filter((x) => x === "optimize").length === 3, "fe.2 box on: Ottimizza on every fabric");
  check(JSON.stringify(hand) === frozen, "fe.1 the open design has not changed (box on)");

  // fe.4
  const ctl = new AbortController();
  const log3: string[] = [];
  const s = await runFabricExport(hand, choice, io(log3, { n: 2, ctl }), ctl.signal);
  check(s.stopped && s.rows.length === 1 && s.rows[0].files.length === 2 && log3.filter((x) => x.startsWith("write")).length === 2, `fe.4 «Interrompi» after the first fabric: its 2 files kept, no more (${s.rows.length} rows)`);
  // fe.5 (0 on #685): two fabrics whose names give the same file never write over each other
  {
    const cot = presets.find((x) => x.id === "cotone")!;
    const twin = { ...cot, id: "mio-cotone", name: { it: "Cotone!", en: "Cotton!" } };
    const two = { ...io([]), presets: () => [...presets, twin] };
    const f = plannedFiles(hand.name, { ...choice, fabrics: ["cotone", "mio-cotone"], formats: ["dst"] }, two).map((x) => x.file);
    check(f.length === 2 && new Set(f).size === 2 && f[1] === `${f[0].replace(/\.dst$/, "")}-2.dst`, `fe.5 «Cotone» and «Cotone!»: two files, the second «-2» (${f.join(" ")})`);
  }
  // with «Ottimizza» on, the order rules against each other stop it before it starts, with «Ottimizza disegno»'s message
  {
    const [a, b] = hand.objects;
    const rules = { ...hand, objects: hand.objects.map((o) => (o.id === a.id ? { ...o, nova: { ...o.nova, order: { before: [b.id] } } } : o.id === b.id ? { ...o, nova: { ...o.nova, order: { before: [a.id] } } } : o)) } as StitchDocument;
    const no = optimizeRefusal(rules, true);
    check(!!no && no.includes(a.name) && no.includes(b.name), `fe.6 order rules against each other: refused before it starts (${no})`);
    check(optimizeRefusal(rules, false) === null && optimizeRefusal(hand, true) === null, "fe.6 …not with the box off, nor with rules that hold");
  }
  // fe.7 (0, after B137/B274): an optimized design (locked whole) starts too, box on and off; the open design unchanged
  {
    const opt = { ...hand, objects: [...hand.objects].reverse(), nova: { ...hand.nova, schemaVersion: 1, optimizations: [{ id: "r-1", level: "design", algorithm: "r/A", params: {}, status: "optimized", objectIds: hand.objects.map((o) => o.id), before: { objects: hand.objects } }] } } as unknown as StitchDocument;
    const still = JSON.stringify(opt);
    for (const optimize of [false, true]) {
      const log: string[] = [];
      const out = io(log);
      const r = await runFabricExport(opt, { ...choice, optimize }, out, new AbortController().signal);
      const cot = (out as unknown as { written: Map<string, StitchDocument> }).written.get("/tmp/ricami/logo-hotel-cotone.dst")!;
      const order = optimize ? [...hand.objects].reverse() : opt.objects;
      check(
        optimizeRefusal(opt, optimize) === null && !r.stopped && r.rows.length === 3 && r.rows.every((x) => x.files.length === 2 && !x.error) && log.filter((x) => x === "optimize").length === (optimize ? 3 : 0)
          && cot.objects.map((o) => o.id).join() === order.map((o) => o.id).join() && JSON.stringify(opt) === still,
        `fe.7 an optimized design, box ${optimize ? "on (from the design before)" : "off (as it is)"}: 3 fabrics, 2 files each, the open design unchanged`,
      );
    }
  }
  done("Esporta per tessuti (B116)");
})();
