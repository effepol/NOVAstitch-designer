// Module 0 (27/12): «Ottimizza disegno» on a design with a group whose start and end the program chose. The pass after
// every edit (refreshAutoEnds, in the same undo step) made the group again as m's plan has it, after «mai peggio di
// oggi» had judged the design: the message told the route's numbers, the design kept the old ones. fratello-ottimizza's
// test does not install the passes, so it did not see it. Here everything the module installs is on.
//   go.1 «Ottimizza disegno»: the design holds the route judged, object by object;
//   go.2 «De-ottimizza»: the design before is back, object by object.

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { initSync } from "../../wasm/pkg/filum_wasm";
import { optimizerEngine } from "../optimizer/optimizerEngine";
import { useStore } from "../../store";
import type { DesignObject, StitchDocument } from "../../types";
import { setLanguage } from "../core/i18n";
import { runCommandAsync } from "../core/commands";
import { setConfirmWholeOpener } from "../core/confirmWhole";
import { stradaAAnswer } from "../optimizer/stradaAEngine";
import { install } from "../optimizer/install";
import { designOptimized } from "../optimizer/deoptimize";
import { installSatinTools } from "./install";
import lettere from "./fratello-lettere.json";
import "./texts";

setLanguage("it");
initSync({ module: readFileSync(path.join(process.cwd(), "src", "wasm", "pkg", "filum_wasm_bg.wasm")) });
const eng = optimizerEngine();
let judged: StitchDocument | null = null;
// «Ottimizza disegno» runs in a worker: here its own function on Node's engine; the brother never answers
class StandIn {
  onmessage: ((e: { data: unknown }) => void) | null = null;
  onerror: ((e: { message: string }) => void) | null = null;
  constructor(public url: URL | string) {}
  postMessage(data: { doc: StitchDocument; params: object; group?: string }) {
    if (data.group) return;
    setTimeout(() => {
      const a = stradaAAnswer(eng, data);
      judged = a.doc;
      this.onmessage?.({ data: a });
    }, 0);
  }
  terminate() {}
}
(globalThis as unknown as { Worker: unknown }).Worker = StandIn;
useStore.setState({ toast: () => undefined } as never);
setConfirmWholeOpener(async () => "confirmed");
install();
const off = installSatinTools();
const st = () => useStore.getState();
const tick = () => new Promise((r) => setTimeout(r, 0));
const sewn = (os: readonly DesignObject[]) => JSON.stringify(os.map((o) => [o.stitch.type, o.link ?? "", o.paths]));

void (async () => {
  for (const name of Object.keys(lettere)) {
    st().setDoc((lettere as unknown as Record<string, StitchDocument>)[name]);
    st().set({ past: [], future: [] } as never);
    await tick();
    if (designOptimized(st().doc)) await runCommandAsync("r.deoptimize.design", {}, { source: "assistant" });
    await tick();
    const before = st().doc;
    judged = null;
    await runCommandAsync("r.optimize.design", {}, { source: "assistant" });
    await tick();
    const after = st().doc;
    if (after === before) {
      check(true, `go.1 ${name}: nothing better found, the design as it was`);
      continue;
    }
    check(sewn(after.objects) === sewn(judged!.objects), `go.1 ${name}: the design holds the route judged (${after.objects.length} objects, ${judged!.objects.length} judged)`);
    await runCommandAsync("r.deoptimize.design", {}, { source: "assistant" });
    await tick();
    check(sewn(st().doc.objects) === sewn(before.objects), `go.2 ${name}: «De-ottimizza» gives the design before back`);
  }
  off();
  done("Dopo Ottimizza il gruppo resta com'è stato giudicato, con tutti i passaggi del modulo accesi");
})();
