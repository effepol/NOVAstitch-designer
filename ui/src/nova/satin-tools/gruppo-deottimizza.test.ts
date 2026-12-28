// Module m, list 0.7 item 9 (B105): after «Ottimizza disegno» and «De-ottimizza», a change of the group's overlap made
// the group fall apart into its pieces: «Ottimizza» writes the group's record anew with its own objects' ids (visits
// -vN, passages -rpN; withGroupRecords), «De-ottimizza» put the objects back and left that record, so its ids were no
// longer in the design and the group read as broken.
//   gd.1 after «De-ottimizza» every id of every group's record is in the design, the same pieces and links as before;
//   gd.3 the same when «De-ottimizza» puts the columns back together (the entry without «before»): the group's state «ok»;
//   gd.2 the group's state is «ok», and a change of its overlap makes it again (still a group, its pieces new);

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { initSync } from "../../wasm/pkg/filum_wasm";
import { optimizerEngine } from "../optimizer/optimizerEngine";
import { useStore } from "../../store";
import type { StitchDocument } from "../../types";
import { setLanguage } from "../core/i18n";
import { runCommand, runCommandAsync } from "../core/commands";
import { setConfirmWholeOpener } from "../core/confirmWhole";
import { stradaAAnswer } from "../optimizer/stradaAEngine";
import { install } from "../optimizer/install";
import { deoptimizeDesign, designOptimized } from "../optimizer/deoptimize";
import { registerSatinToolCommands } from "./commands";
import { splitGroupState } from "./group";
import lettere from "./fratello-lettere.json";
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
const off = registerSatinToolCommands();
const st = () => useStore.getState();
const tick = () => new Promise((r) => setTimeout(r, 0));
const missing = (d: StitchDocument) => {
  const ids = new Set(d.objects.map((o) => o.id));
  return (d.nova?.splitGroups ?? []).flatMap((g) => [...g.pieceIds, ...(g.linkIds ?? []), ...(g.contourUnderlayIds ?? [])].filter((x) => !ids.has(x)));
};

void (async () => {
  st().setDoc((lettere as unknown as Record<string, StitchDocument>)["08-lettera-b"]);
  st().set({ past: [], future: [] } as never);
  await tick();
  if (designOptimized(st().doc)) await runCommandAsync("r.deoptimize.design", {}, { source: "assistant" });
  await tick();
  const g0 = st().doc.nova!.splitGroups![0];
  check(!!g0 && missing(st().doc).length === 0, "gd.0 the design opened: one group at least, its record whole");

  await runCommandAsync("r.optimize.design", {}, { source: "assistant" });
  await tick();
  check(designOptimized(st().doc), "gd.0 the design optimized");
  await runCommandAsync("r.deoptimize.design", {}, { source: "assistant" });
  await tick();
  const d = st().doc;
  check(!designOptimized(d), "gd.0 the design de-optimized");

  // --- gd.1 ------------------------------------------------------------------------------------------------------
  const lost = missing(d);
  check(lost.length === 0, `gd.1 after «De-ottimizza» every id of the groups' records is in the design (missing: ${lost.slice(0, 6).join(" ")})`);

  const back = d.nova!.splitGroups!.find((x) => x.id === g0.id);
  const same = (a: string[] = [], b: string[] = []) => [...a].sort().join() === [...b].sort().join();
  check(!!back && same(back.pieceIds, g0.pieceIds) && same(back.linkIds, g0.linkIds), "gd.1 the record as before «Ottimizza»: the same pieces and links");

  // --- gd.2 ------------------------------------------------------------------------------------------------------
  const g = d.nova!.splitGroups!.find((x) => x.id === g0.id)!;
  check(!!g && splitGroupState(d, g).state === "ok", `gd.2 the group's state: ${g ? splitGroupState(d, g).state : "gone"}`);
  runCommand("m.split.setOverlap", { group: g0.id, overlap: (g0.overlap ?? 0.3) + 0.2 });
  const after = st().doc;
  const still = after.nova?.splitGroups?.find((x) => x.id === g0.id);
  check(!!still && still.pieceIds.length > 0 && after.objects.filter((o) => o.group === g0.id).length > 0, "gd.2 the overlap changed: still a group, its pieces in it");

  // --- gd.3 ------------------------------------------------------------------------------------------------------
  st().setDoc((lettere as unknown as Record<string, StitchDocument>)["08-lettera-b"]);
  st().set({ past: [], future: [] } as never);
  await tick();
  await runCommandAsync("r.optimize.design", {}, { source: "assistant" });
  await tick();
  const o3 = st().doc;
  const noBefore = { ...o3, nova: { ...o3.nova!, optimizations: (o3.nova as unknown as { optimizations: { algorithm: string; before?: unknown }[] }).optimizations.map((x) => (x.algorithm === "r/A" ? { ...x, before: undefined } : x)) } } as StitchDocument;
  const cols = deoptimizeDesign(noBefore);
  const g3 = cols.nova?.splitGroups?.find((x) => x.id === g0.id);
  check(cols !== noBefore && missing(cols).length === 0 && !!g3 && splitGroupState(cols, g3).state === "ok", `gd.3 the columns put back together: every id in the design, the group's state ${g3 ? splitGroupState(cols, g3).state : "gone"}`);

  off();
  done("Il gruppo resta gruppo dopo De-ottimizza e il cambio del sormonto (lista 0.7, voce 9)");
})();
