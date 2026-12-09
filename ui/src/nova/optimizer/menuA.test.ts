// Module r: «Ottimizza disegno» of the menu on strada A (Signor Poletti, rev 1947). Filum's optimizeOrder asks 0's
// replacement; r's runs strada A in its worker (here a stand-in Worker answering with the worker's own function on
// Node's engine) and the result is applied as one Undo step, with the message before → after.
// - a.1 the menu's action gives strada A's design (visits of the columns), the same as the worker's function;
// - a.2 one Undo step: Undo gives the design back as it was;
// - a.3 the message: trims, jumps and straight stitch in sight, before → after;
// - a.4 a worker that fails: nothing applied, an error message.

import { check, done } from "../core/testkit";
import type { StitchDocument } from "../../types";
import { emptyDoc, useStore } from "../../store";
import { satin } from "../font-creator/fontkit";
import { replaceAction } from "../core/actionReplacement";
import { StitchEngine } from "../../wasm/pkg/filum_wasm";
import { stradaAAnswer, type StradaAEngine } from "./stradaAEngine";
import { install } from "./install";

const eng = new StitchEngine() as unknown as StradaAEngine;
let fail = false;
const posted: unknown[] = [];
class StandIn {
  onmessage: ((e: { data: unknown }) => void) | null = null;
  onerror: ((e: { message: string }) => void) | null = null;
  constructor(public url: URL | string) {}
  postMessage(data: { doc: StitchDocument; params: object }) {
    posted.push(data.params);
    setTimeout(() => this.onmessage?.({ data: fail ? { ok: false, error: "prova" } : stradaAAnswer(eng, data) }), 0);
  }
  terminate() {}
}
(globalThis as unknown as { Worker: unknown }).Worker = StandIn;
const toasts: { text: string; kind?: string }[] = [];
useStore.setState({ toast: (text: string, kind?: string) => void toasts.push({ text, kind }) } as never);
install();

const RED = { id: "k1", name: "Rosso", color: "#cc0000", brand: "", code: "" };
const doc: StitchDocument = { ...emptyDoc(), threads: [RED], objects: [satin("A", 0, 0, 10, 0, 2), satin("B", 0, 20, 10, 20, 2)].map((o) => ({ ...o, thread: "k1" })) };

void (async () => {
  useStore.getState().setDoc(doc);
  const start = useStore.getState().doc;
  const past = useStore.getState().past.length;
  const ran = await replaceAction("optimizeOrder");
  const now = useStore.getState().doc;
  const want = stradaAAnswer(eng, { doc: start, params: { rounds: 150, tries: 400 } }).doc;
  check(ran && JSON.stringify(now.objects) === JSON.stringify(want.objects) && now.objects.some((o) => (o as { visitOf?: string }).visitOf), `a.1 the menu gives strada A's design (${now.objects.map((o) => o.id).join(" ")}; worker asked with ${JSON.stringify(posted[0])})`);
  check(useStore.getState().past.length === past + 1, "a.2 one Undo step");
  useStore.getState().undo();
  check(useStore.getState().doc.objects.map((o) => o.id).join() === "A,B", "a.2 Undo: the design as it was");
  const msg = toasts.find((x) => x.kind === "info" && /→/.test(x.text));
  check(!!msg && /\d+ → \d+/.test(msg.text), `a.3 the message before → after (${msg?.text})`);
  fail = true;
  toasts.length = 0;
  const before = useStore.getState().doc;
  await replaceAction("optimizeOrder");
  check(useStore.getState().doc === before && toasts.some((x) => x.kind === "error"), `a.4 a worker that fails: nothing applied, an error message (${toasts.map((x) => x.text).join(" | ")})`);
  done("menuA");
})();
