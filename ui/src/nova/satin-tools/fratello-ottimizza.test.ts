// Module m (0's report, 26/12): «Ottimizza disegno» and «De-ottimizza» now write the groups' records anew
// (withGroupRecords: pieceIds and linkIds), so the «fratello minore» took them for a group made again by m and made it
// again after «mai peggio di oggi» had judged the design. On a change these two commands commit the brother starts
// nothing. A group made again by m starts it as before.
//   fo.1 «Ottimizza disegno» on a design with a group: its records change, the brother is not called;
//   fo.2 «De-ottimizza»: the brother is not called;
//   fo.4 «Ottimizza disegno» from its button (0's replaceAction): the brother is not called (board B297);
//   fo.3 the group made again by m (its overlap, m.split.setOverlap): the brother is called, once.

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { initSync } from "../../wasm/pkg/filum_wasm";
import { optimizerEngine } from "../optimizer/optimizerEngine";
import { useStore } from "../../store";
import type { StitchDocument } from "../../types";
import { setLanguage } from "../core/i18n";
import { runCommand, runCommandAsync } from "../core/commands";
import { replaceAction } from "../core/actionReplacement";
import { setConfirmWholeOpener } from "../core/confirmWhole";
import { stradaAAnswer } from "../optimizer/stradaAEngine";
import { install } from "../optimizer/install";
import { designOptimized } from "../optimizer/deoptimize";
import { registerSatinToolCommands } from "./commands";
import { brotherWatch } from "./fratelloWatch";
import lettere from "./fratello-lettere.json";
import "./texts";

setLanguage("it");
initSync({ module: readFileSync(path.join(process.cwd(), "src", "wasm", "pkg", "filum_wasm_bg.wasm")) });
const eng = optimizerEngine();
// «Ottimizza disegno» runs in a worker: here its own function on Node's engine (as comandiA.test.ts)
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
const off = registerSatinToolCommands();
const st = () => useStore.getState();
const tick = () => new Promise((r) => setTimeout(r, 0));
const pieces = (d: StitchDocument) => JSON.stringify((d.nova?.splitGroups ?? []).map((g) => [g.pieceIds, g.linkIds]));

void (async () => {
  const calls: string[] = [];
  const stop = brotherWatch(async (_d, g) => {
    calls.push(g);
    return null;
  });
  // opened as loadDoc opens a design: set, then the undo list emptied
  st().setDoc((lettere as unknown as Record<string, StitchDocument>)["08-lettera-b"]);
  st().set({ past: [], future: [] } as never);
  await tick();
  if (designOptimized(st().doc)) await runCommandAsync("r.deoptimize.design", {}, { source: "assistant" });
  await tick();
  calls.length = 0;

  // --- fo.1 «Ottimizza disegno» ------------------------------------------------------------------------------------
  const before = st().doc;
  await runCommandAsync("r.optimize.design", {}, { source: "assistant" });
  await tick();
  const after = st().doc;
  check(after !== before && designOptimized(after), "fo.1 the design optimized, one change");
  check(pieces(after) !== pieces(before), "fo.1 the groups' records written anew by Ottimizza (the case of 0's report)");
  check(calls.length === 0, `fo.1 «Ottimizza disegno»: the brother not called (${calls.length})`);

  // --- fo.2 «De-ottimizza» -----------------------------------------------------------------------------------------
  calls.length = 0;
  await runCommandAsync("r.deoptimize.design", {}, { source: "assistant" });
  await tick();
  check(!designOptimized(st().doc) && st().doc !== after, "fo.2 the design de-optimized");
  check(calls.length === 0, `fo.2 «De-ottimizza»: the brother not called (${calls.length})`);

  // --- fo.4 the button (board B297: it was not known as the optimizer's, so the brother started again) ----------------
  calls.length = 0;
  await replaceAction("optimizeOrder");
  await tick();
  check(designOptimized(st().doc), "fo.4 the button: the design optimized");
  check(calls.length === 0, `fo.4 the button: the brother not called (${calls.length})`);

  // --- fo.3 the group made again by m ----------------------------------------------------------------------------
  // a watch of its own, on the design opened again (the one above has tried the groups it saw)
  stop();
  st().setDoc((lettere as unknown as Record<string, StitchDocument>)["08-lettera-b"]);
  st().set({ past: [], future: [] } as never);
  await tick();
  calls.length = 0;
  const stop3 = brotherWatch(async (_d, g) => {
    calls.push(g);
    return null;
  });
  const g = st().doc.nova!.splitGroups![0];
  runCommand("m.split.setOverlap", { group: g.id, overlap: (g.overlap ?? 0.3) + 0.2 });
  check(st().doc.nova!.splitGroups![0]?.pieceIds.join() !== g.pieceIds.join(), "fo.3 the group made again, its pieces new");
  await tick();
  check(calls.length === 1 && calls[0] === g.id, `fo.3 the group made again by m: the brother called once (${calls.length})`);

  stop3();
  off();
  done("Il fratello minore non rifà i gruppi dopo Ottimizza e De-ottimizza (segnalazione di 0, 26/12)");
})();
