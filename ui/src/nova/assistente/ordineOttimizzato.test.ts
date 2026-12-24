// Module p: set_order on an optimized design (0's block in b.reorder, PR 4 commit 491331e). On module b's small
// bench design «12-misto» (core/sequenza-pr4), optimized for real through optimize_order (r's commands, Strada A in
// a stand-in Worker, as ottimizza.test.ts). 0's refusal is a CommandError "optimized" (#438, rev 2231):
//  o.1 before Ottimizza: set_order moves the objects as always
//  o.2 optimized: a move of one of Ottimizza's pieces (-vN, -rpN, -rzN) is refused «optimized», with the message
//      «Disegno ottimizzato: per cambiare l'ordine serve De-ottimizza, che l'utente deve confermare»; the design as
//      it was, no Undo step, no window: the model does not run De-ottimizza by itself
//  o.2 also: a column Ottimizza left whole (rev 2443), its own id, or, when there is none, an object that is no piece: moved, refused the same way
//  o.3 an object put between two pieces (or, when no two are next to each other, a piece and the object beside it):
//      refused the same way
//  o.4 a place it is already in: no step, changed false, no refusal
//  o.5 after De-ottimizza (the user's yes, optimize_order unoptimize): set_order moves the objects again

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import type { StitchDocument } from "../../types";
import { useStore } from "../../store";
import { readProject } from "../format/read";
import { setConfirmWholeOpener, type WholeAction } from "../core/confirmWhole";
import { setLanguage } from "../core/i18n";
import { installFilumCommands } from "../core/filumCommands";
import { registerSequenceCommands } from "../sequence/commands";
import { initSync } from "../../wasm/pkg/filum_wasm";
import { optimizerEngine } from "../optimizer/optimizerEngine";
import { stradaAAnswer } from "../optimizer/stradaAEngine";
import { install as installOptimizer } from "../optimizer/install";
import { designOptimized } from "../optimizer/deoptimize";
import { handleRequest, type Gate, type WindowReply } from "./bridge";
import { installTools } from "./install";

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
const confirms: WholeAction[] = [];
setConfirmWholeOpener(async (action) => {
  confirms.push(action);
  return "confirmed";
});

const FILE = path.join(process.cwd(), "src", "nova", "core", "sequenza-pr4", "12-misto.nsd");
const s = () => useStore.getState();
const ids = (d: StitchDocument = s().doc) => d.objects.map((o) => o.id);
const piece = (id: string) => /-(v|rp|rz)\d+$/.test(id);

void (async () => {
  setLanguage("it");
  installFilumCommands();
  registerSequenceCommands();
  installOptimizer();
  installTools();
  const chat: Gate = { switchOn: () => true, askConsent: async () => true, dragging: () => false, inProgram: true };
  let n = 0;
  const call = (tool: string, args: Record<string, unknown>) => handleRequest({ id: ++n, tool, args }, chat);
  const res = (r: WindowReply) => (r.ok ? (r.result as Record<string, any>) : null);
  const why = (r: WindowReply) => (r.ok ? `ok ${JSON.stringify((r.result as any).order?.map((x: any) => x.id))}` : `${r.code}: ${r.reason}`);
  const blocked = (r: WindowReply) =>
    !r.ok && r.code === "optimized" && r.field === "ids" && r.reason.includes("Disegno ottimizzato: per cambiare l'ordine serve De-ottimizza, che l'utente deve confermare");

  const before = readProject("12-misto.nsd", readFileSync(FILE)).doc;
  s().setDoc(before);
  s().set({ past: [], future: [], selection: [] });

  // o.1
  const first = ids();
  let r = await call("set_order", { ids: [first[first.length - 1]], place: 1 });
  check(res(r)?.changed === true && ids()[0] === first[first.length - 1], `o.1 12-misto not optimized: set_order moves as always (${why(r)})`);
  s().undo();
  check(ids().join() === first.join(), "    Undo: the order of the file");

  // optimized for real, with the user's yes
  r = await call("optimize_order", { action: "optimize", user_confirmed: true, design_finished: true });
  const opt = s().doc;
  check(res(r)?.changed === true && designOptimized(opt) && ids(opt).some(piece), `12-misto optimized by Ottimizza: its pieces ${ids(opt).filter(piece).join(" ")}`);
  confirms.length = 0;
  const steps = s().past.length;

  // o.2: a piece of Ottimizza moved twice, each time where it is not: to the end (one before, when the optimizer
  // already sews it last), then to the start (place 2, when it sews it first), whatever order Ottimizza chose
  const order = ids(opt);
  const p = order.find(piece)!;
  const pAt = order.indexOf(p) + 1;
  for (const place of [pAt === order.length ? order.length - 1 : order.length, pAt === 1 ? 2 : 1]) {
    r = await call("set_order", { ids: [p], place });
    check(blocked(r) && s().doc === opt && s().past.length === steps && confirms.length === 0 && designOptimized(s().doc), `o.2 the piece ${p} to place ${place}: refused «optimized», the design as it was, no step, no window (${why(r)})`);
  }
  check(!r.ok && /non farlo da solo/.test(r.reason) && /Niente è stato cambiato/.test(r.reason), "    the message says to ask the user, not to do it alone");

  // o.2 again, on a column Ottimizza left whole (rev 2443: alone between two trims it keeps its own id): its place is
  // Ottimizza's as well
  // (after #572 and #576 12-misto has none: then an object of Ottimizza's order that is no piece, as R1, is moved: the
  // same rule, objectIds; the name says which case was tried)
  const whole = order.filter((x) => !piece(x) && opt.objects.find((o) => o.id === x)!.stitch.type === "satin");
  const moved = whole.length ? whole : order.filter((x) => !piece(x)).slice(0, 1);
  check(moved.length > 0, `    12-misto optimized has ${whole.length ? "a column left whole" : "no column left whole: an object that is no piece instead"} (${moved.join(", ")})`);
  for (const id of moved) {
    r = await call("set_order", { ids: [id], place: order.indexOf(id) === 0 ? 2 : 1 });
    check(blocked(r) && s().doc === opt && s().past.length === steps, `o.2 ${whole.length ? "the whole column" : "the object, no piece,"} ${id} moved: refused the same way (${why(r)})`);
  }

  // o.3: an object put between two others Ottimizza ordered, wherever: two pieces next to each other when there are,
  // else a piece and the object beside it (with the whole columns two pieces may not be next to each other)
  const both = order.findIndex((id, i) => i > 0 && piece(id) && piece(order[i - 1]));
  const at = both > 0 ? both : order.findIndex((id, i) => i > 0 && (piece(id) || piece(order[i - 1])));
  const other = order.find((_, i) => i !== at && i !== at - 1)!;
  check(at > 0 && !!other, "    12-misto optimized has a piece with an object beside it, and another object to move");
  r = await call("set_order", { ids: [other], place: at + (order.indexOf(other) < at ? 0 : 1) });
  check(blocked(r) && s().doc === opt && s().past.length === steps, `o.3 (${both > 0 ? "two pieces next to each other" : "no two pieces next to each other: a piece and the object beside it"}) ${other} put between ${order[at - 1]} and ${order[at]}: refused the same way (${why(r)})`);

  // o.4: where it already is
  r = await call("set_order", { ids: [order[0]], place: 1 });
  check(res(r)?.changed === false && s().doc === opt && s().past.length === steps, `o.4 already in place: changed false, no step (${why(r)})`);

  // o.5: De-ottimizza with the user's yes, then the order changes again
  r = await call("optimize_order", { action: "unoptimize", user_confirmed: true });
  check(res(r)?.changed === true && !designOptimized(s().doc) && confirms.includes("deoptimize"), "o.5 De-ottimizza with the user's yes: the design before");
  const back = ids();
  r = await call("set_order", { ids: [back[back.length - 1]], place: 1 });
  check(res(r)?.changed === true && ids()[0] === back[back.length - 1], `    set_order moves the objects again (${why(r)})`);

  done("assistente/ordineOttimizzato");
})();
