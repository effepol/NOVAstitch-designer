// Module m, B110 (r's cause, B209): the letter «k» and the tribal 03 («sua»), optimized, then moved and turned as the
// canvas does it (0.transform, with m's edit pass refreshAutoEnds installed), then «De-ottimizza».
//   gv.1 B137 (rev 2935): the window no longer moves or turns an optimized design: 0.transform refuses («optimized»),
//        nothing changes. A design moved or turned by a version before (saved, opened again) is still optimized and
//        keeps the same objects;
//   gv.2 «De-ottimizza» then gives the pieces before «Ottimizza», moved or turned the same way: the same objects and stitches.

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { initSync } from "../../wasm/pkg/filum_wasm";
import { optimizerEngine } from "../optimizer/optimizerEngine";
import { emptyDoc, useStore } from "../../store";
import type { DesignObject, StitchDocument } from "../../types";
import { setLanguage } from "../core/i18n";
import { CommandError, getCommand, runCommand, runCommandAsync } from "../core/commands";
import { runEditPasses } from "../core/registry";
import { setConfirmWholeOpener } from "../core/confirmWhole";
import { planWith, stradaAAnswer } from "../optimizer/stradaAEngine";
import { install } from "../optimizer/install";
import { installFilumCommands } from "../core/filumCommands";
import { designOptimized } from "../optimizer/deoptimize";
import { installSatinTools } from "./install";
import { applySplit, type Line } from "./split";
import lettere from "./fratello-lettere.json";
import tribal from "./tribal.json";
import "./texts";

setLanguage("it");
initSync({ module: readFileSync(path.join(process.cwd(), "src", "wasm", "pkg", "filum_wasm_bg.wasm")) });
const eng = optimizerEngine();
class StandIn {
  onmessage: ((e: { data: unknown }) => void) | null = null;
  onerror: ((e: { message: string }) => void) | null = null;
  constructor(public url: URL | string) {}
  postMessage(data: { doc: StitchDocument; params: object }) {
    setTimeout(() => this.onmessage?.({ data: stradaAAnswer(eng, data) }), 0);
  }
  terminate() {}
}
(globalThis as unknown as { Worker: unknown }).Worker = StandIn;
useStore.setState({ toast: () => undefined } as never);
setConfirmWholeOpener(async () => "confirmed");
install();
const offF = installFilumCommands();
let offM = installSatinTools();
const st = () => useStore.getState();
const tick = () => new Promise((r) => setTimeout(r, 0));
const settle = async () => {
  for (let i = 0; i < 30; i++) await tick();
};
const ids = (d: StitchDocument) => d.objects.map((o) => o.id).sort().join(" ");
const stitches = (d: StitchDocument) => [...planWith(eng, d).coords].map((v) => v.toFixed(2)).join(",");

const T = tribal as unknown as { paths: DesignObject["paths"]; sua: { cuts: Line[]; directions: Line[] } };
const FILL = { type: "fill", method: "tatami", angle: 0, rowSpacing: 0.4, maxStitchLength: 3, underlay: true };
const tri = applySplit(
  { ...emptyDoc(), threads: [{ id: "T1", name: "Nero", color: "#060606", brand: "", code: "" }], objects: [{ id: "tri", name: "tri", thread: "T1", visible: true, locked: false, paths: T.paths, stitch: FILL as DesignObject["stitch"], trimAfter: false, stopAfter: false }] } as StitchDocument,
  { id: "tri", cuts: T.sua.cuts, directions: T.sua.directions },
);
const designs: [string, StitchDocument][] = [["la «k»", (lettere as unknown as Record<string, StitchDocument>)["07-lettera-k"]], ["il tribale 03 «sua»", tri]];
const ways: [string, object][] = [["spostato", { move: [10, 10] }], ["girato", { rotate: 90 }]];

const open = async (d: StitchDocument) => {
  st().setDoc(d);
  st().set({ past: [], future: [] } as never);
  await settle();
  if (designOptimized(st().doc)) await runCommandAsync("r.deoptimize.design", {}, { source: "assistant" });
  await settle();
};

void (async () => {
  for (const [name, doc] of designs) {
    for (const [how, arg] of ways) {
      await open(doc);
      const orig = st().doc;
      await runCommandAsync("r.optimize.design", {}, { source: "assistant" });
      await settle();
      const opt = st().doc;
      if (!designOptimized(opt)) {
        check(false, `gv.0 ${name}: «Ottimizza» found nothing better here, the case not tried`);
        continue;
      }
      const params = { ids: opt.objects.map((o) => o.id), ...arg };
      let refused: unknown = null;
      try {
        runCommand("0.transform", params);
      } catch (e) {
        refused = e;
      }
      await settle();
      check(refused instanceof CommandError && refused.code === "optimized" && st().doc === opt, `gv.1 ${name} ${how}: refused, locked whole (B137)`);
      // as a version before moved it, with m's pass, saved and opened again
      st().setDoc(structuredClone(runEditPasses(opt, getCommand("0.transform")!.apply(opt, params as never) as StitchDocument)));
      await settle();
      const moved = st().doc;
      check(designOptimized(moved) && ids(moved) === ids(opt), `gv.1 ${name} ${how}: still optimized, the same ${opt.objects.length} objects (${designOptimized(moved)}, ${moved.objects.length})`);
      await runCommandAsync("r.deoptimize.design", {}, { source: "assistant" });
      await settle();
      const back = st().doc;
      // the reference: the pieces before «Ottimizza», moved or turned the same way, as they are (m's pass off: on a
      // group not optimized it would make the group again, with new pieces, which «De-ottimizza» does not)
      await open(orig);
      offM();
      runCommand("0.transform", { ids: st().doc.objects.map((o) => o.id), ...arg });
      await settle();
      const want = st().doc;
      offM = installSatinTools();
      check(ids(back) === ids(want) && stitches(back) === stitches(want), `gv.2 ${name} ${how}, then «De-ottimizza»: the design before, ${how} the same way, the same stitches`);
    }
  }
  offM();
  offF();
  done("La «k» e il tribale 03 restano ottimizzati spostati e girati (B110)");
})();
