// Replacing one of Filum's actions (registerActionReplacement; contract rev 1888, for module r).
// s.1 nothing registered: Filum's optimizeOrder as before (the hook answers false);
// s.2 registered: it runs instead, gets the design, its result in one commit (one Undo step);
// s.3 null: nothing applied, no commit;
// s.4 the design changed during the computation: nothing applied, a message;
// s.8 canRun (rev 2043): a replacement that cannot run on this design says so before the confirmation;
// s.5 a replacement that throws: nothing applied, an error message;
// s.6 one per action; removed: Filum's again;
// s.9 applied as the program's own change, not a manual edit (board B297): nothing recorded in nova.edited;
// s.7 a long computation: a message after BUSY_AFTER ms; asked again meanwhile: ignored.

import { check, done } from "./testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import type { DesignObject, StitchDocument } from "../../types";
import { emptyDoc, useStore } from "../../store";
import { actionReplacement, BUSY_AFTER, registerActionReplacement, replaceAction } from "./actionReplacement";
import { setConfirmWholeOpener } from "./confirmWhole";

const src = (...p: string[]) => readFileSync(path.join(process.cwd(), "src", ...p), "utf8");
const obj = (id: string): DesignObject =>
  ({ id, name: id, thread: "T", visible: true, locked: false, trimAfter: false, stopAfter: false, paths: [], stitch: { type: "running" } }) as unknown as DesignObject;
const ids = () => useStore.getState().doc.objects.map((o) => o.id).join();
const toasts: { text: string; kind?: string }[] = [];
useStore.setState({ toast: (text: string, kind?: "info" | "error" | "success") => void toasts.push({ text, kind }) } as never);
const reset = () => {
  useStore.getState().setDoc({ ...emptyDoc(), objects: [obj("a"), obj("b"), obj("c")] });
  toasts.length = 0;
};

void (async () => {
  // s.1
  reset();
  check((await replaceAction("optimizeOrder")) === false && ids() === "a,b,c", "s.1 nothing registered: the hook answers false, nothing changes");
  const actions = src("lib", "actions.ts");
  check(/export async function optimizeOrder\(\) \{\s*if \(unfinished\(\) && !\(await finishFirst\(\)\)\) return; \/\/ NOVAstitch[^\n]*\n\s*const s = useStore\.getState\(\);\s*if \(!s\.doc\.objects\.length\) return;\s*\/\/ NOVAstitch[^\n]*\n\s*if \(await replaceAction\("optimizeOrder"\)\) return;\s*const r = await engine\.optimize\(s\.doc\);/.test(actions), "s.1 actions.ts: Filum's optimizeOrder finishes the lettering being edited (module q, B69), asks the hook first, then runs as before");

  // s.2
  reset();
  let got: StitchDocument | undefined;
  const off = registerActionReplacement({
    id: "r.optimize",
    module: "r",
    action: "optimizeOrder",
    run: async (d) => {
      got = d;
      await new Promise((r) => setTimeout(r, 5));
      return { ...d, objects: [...d.objects].reverse() };
    },
  });
  const before = useStore.getState().doc;
  const past = useStore.getState().past?.length ?? 0;
  check((await replaceAction("optimizeOrder")) === true && ids() === "c,b,a", "s.2 registered: it runs instead and its order is applied");
  check(got === before, "s.2 it gets the design as it was when the action started");
  check((useStore.getState().past?.length ?? 0) === past + 1, "s.2 one commit: one Undo step");
  useStore.getState().undo();
  check(ids() === "a,b,c", "s.2 one Undo: back to before");

  // s.4
  reset();
  const run = replaceAction("optimizeOrder");
  // during the computation (rev 2034: the design is taken once the confirmation is answered)
  await new Promise((r) => setTimeout(r, 1));
  useStore.getState().commit((d) => ({ ...d, objects: [...d.objects, obj("d")] }));
  check((await run) === true && ids() === "a,b,c,d", "s.4 the design changed meanwhile: the edit stays, nothing applied");
  check(toasts.length === 1 && toasts[0].kind === "info" && /cambiato|changed/.test(toasts[0].text), `s.4 a message says so (${toasts[0]?.text})`);
  off();

  // s.8 (rev 2043): canRun refuses before the confirmation: its message, no window, nothing runs
  reset();
  let ran6 = 0;
  const asked6: string[] = [];
  setConfirmWholeOpener(async (a) => (asked6.push(a), "confirmed"));
  const off6 = registerActionReplacement({ id: "r.six", module: "r", action: "optimizeOrder", canRun: () => "already", run: (d) => (ran6++, d) });
  const past6 = useStore.getState().past?.length ?? 0;
  check((await replaceAction("optimizeOrder")) === true && ran6 === 0 && asked6.length === 0 && toasts.map((x) => `${x.kind}:${x.text}`).join() === "info:already" && (useStore.getState().past?.length ?? 0) === past6, "s.8 canRun says no: its message, no confirmation, nothing runs");
  off6();
  const off6b = registerActionReplacement({ id: "r.six", module: "r", action: "optimizeOrder", canRun: () => null, run: (d) => (ran6++, d) });
  await replaceAction("optimizeOrder");
  check(ran6 === 1 && asked6.join() === "optimize", "s.8 canRun null: the confirmation, then it runs");
  off6b();
  setConfirmWholeOpener(null);

  // s.3
  reset();
  const offNull = registerActionReplacement({ id: "r.null", module: "r", action: "optimizeOrder", run: () => null });
  const p3 = useStore.getState().past?.length ?? 0;
  check((await replaceAction("optimizeOrder")) === true && ids() === "a,b,c" && (useStore.getState().past?.length ?? 0) === p3, "s.3 null: nothing applied, no commit");
  offNull();

  // s.5
  reset();
  const err = console.error;
  console.error = () => {};
  const offErr = registerActionReplacement({ id: "r.err", module: "r", action: "optimizeOrder", run: () => { throw new Error("boom"); } });
  const r5 = await replaceAction("optimizeOrder");
  console.error = err;
  check(r5 === true && ids() === "a,b,c" && toasts.length === 1 && toasts[0].kind === "error" && toasts[0].text.includes("boom"), "s.5 it throws: nothing applied, an error message, Filum's action does not run");

  // s.6
  let refused = false;
  try {
    registerActionReplacement({ id: "x.other", module: "x", action: "optimizeOrder", run: () => null });
  } catch {
    refused = true;
  }
  check(refused, "s.6 one replacement per action: a second one is refused");
  offErr();
  check(!actionReplacement("optimizeOrder") && (await replaceAction("optimizeOrder")) === false, "s.6 removed: Filum's action again");

  // s.9 (board B297): the ties «Optimise design» changes are not the user's
  reset();
  const offTies = registerActionReplacement({ id: "r.ties", module: "r", action: "optimizeOrder", run: (d) => ({ ...d, objects: d.objects.map((o) => ({ ...o, ties: "none" }) as DesignObject) }) });
  await replaceAction("optimizeOrder");
  offTies();
  const marks = () => useStore.getState().doc.objects.flatMap((o) => o.nova?.edited ?? []).join();
  check(useStore.getState().doc.objects.every((o) => o.ties === "none") && marks() === "", `s.9 the ties changed by the replacement: not a manual edit (${marks()})`);
  useStore.getState().commit((d) => ({ ...d, objects: d.objects.map((o) => (o.id === "a" ? ({ ...o, ties: "both" } as DesignObject) : o)) }));
  check(marks() === "ties", `s.9 changed by hand after: recorded (${marks()})`);

  // s.7
  reset();
  let runs = 0;
  const offSlow = registerActionReplacement({
    id: "r.slow",
    module: "r",
    action: "optimizeOrder",
    run: async (d) => {
      runs++;
      await new Promise((r) => setTimeout(r, BUSY_AFTER + 100));
      return { ...d, objects: [...d.objects].reverse() };
    },
  });
  const first = replaceAction("optimizeOrder");
  const again = await replaceAction("optimizeOrder");
  await first;
  offSlow();
  check(again === true && runs === 1 && ids() === "c,b,a", "s.7 asked again while computing: ignored, one run, one result");
  check(toasts.length === 1 && toasts[0].kind === "info" && /corso|Working/.test(toasts[0].text), `s.7 a long one: a message while it computes (${toasts[0]?.text})`);
  reset();
  const offQuick = registerActionReplacement({ id: "r.quick", module: "r", action: "optimizeOrder", run: (d) => ({ ...d }) });
  await replaceAction("optimizeOrder");
  await new Promise((r) => setTimeout(r, BUSY_AFTER + 50));
  offQuick();
  check(toasts.length === 0, "s.7 a quick one: no message");

  done("sostituzione di un'azione di Filum");
})();
