// The lock (module 0, PR 5, rev 2208): a locked object is seen and sewn; it is not picked on the canvas, not moved,
// changed or deleted (picked only from the Sequence); in the Sequence it shows its lock and is not dragged; Ottimizza
// leaves its place in the order, its start and its end as they are.
// l.1 Ottimizza (strada A) with two threads, a locked satin in each with the user's S and E (E halfway along): each
//     stays whole and unchanged (S and E too), between the same neighbours, in its own thread; the threads' order kept
// l.2 b.reorder refuses to move a locked object (CommandError «locked», the design unchanged); a locked object left in
//     its place, and the others moved around it, as before
// l.3 «Elimina» keeps a locked object; the stitch settings (updateStitch) leave it unchanged
// l.4 the canvas does not pick it; the Sequence does not drag a locked row or group, and its lock says what it does
import { check, done } from "./testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import type { DesignObject, StitchDocument } from "../../types";
import { emptyDoc, useStore } from "../../store";
import { satin } from "../font-creator/fontkit";
import { optimizerEngine } from "../optimizer/optimizerEngine";
import { stradaAAnswer } from "../optimizer/stradaAEngine";
import { CommandError, runCommand } from "./commands";
import { registerSequenceCommands } from "../sequence/commands";
import { lockedMoved } from "./lockedObjects";
import { setLanguage, t } from "./i18n";
import it from "./it.json";
import { PROGRAM_SEARCH } from "../optimizer/params";

setLanguage("it");
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const RED = { id: "k1", name: "Rosso", color: "#cc0000", brand: "", code: "" };
const BLUE = { id: "k2", name: "Blu", color: "#0000cc", brand: "", code: "" };
const of = (o: DesignObject) => (o as { visitOf?: string }).visitOf ?? o.id;
const list = (l: DesignObject[]) => l.map((o) => o.id).join(" ");

// l.1
{
  const three = (k: string, dx: number, p: string): DesignObject[] =>
    [satin(`${p}1`, dx, 0, dx + 10, 0, 2), satin(`${p}2`, dx + 10, 0, dx + 10, 10, 2), satin(`${p}3`, dx, 0, dx, 10, 2)].map((o) => ({ ...o, thread: k }));
  const lockedSE = (o: DesignObject, dx: number): DesignObject => ({ ...o, locked: true, start: [dx + 10, 10], end: [dx + 10, 5] });
  const objects = [...three("k1", 0, "A"), ...three("k2", 20, "B")].map((o) => (o.id === "A2" ? lockedSE(o, 0) : o.id === "B2" ? lockedSE(o, 20) : o));
  const doc: StitchDocument = { ...emptyDoc(), threads: [RED, BLUE], objects };
  const eng = optimizerEngine();
  const out = (stradaAAnswer(eng, { doc, params: PROGRAM_SEARCH }) as unknown as { doc: StitchDocument }).doc.objects;
  for (const id of ["A2", "B2"]) {
    const was = doc.objects.find((o) => o.id === id)!;
    const now = out.filter((o) => of(o) === id);
    check(now.length === 1 && same(now[0], was), `l.1 ${id} (locked, S and E of the user) kept whole and unchanged (${list(out)})`);
    const i = out.indexOf(now[0]), p = id[0];
    check(out.slice(0, i).filter((o) => o.thread === was.thread).every((o) => of(o) === `${p}1`) && out.slice(i + 1).filter((o) => o.thread === was.thread).every((o) => of(o) === `${p}3`), `l.1 ${id} stays between ${p}1 and ${p}3 in its thread (${list(out)})`);
  }
  const firstK2 = out.findIndex((o) => o.thread === "k2");
  check(firstK2 > 0 && out.slice(0, firstK2).every((o) => o.thread === "k1") && out.slice(firstK2).every((o) => o.thread === "k2"), `l.1 the threads' order kept: red, then blue (${out.map((o) => o.thread).join(" ")})`);
  check(["A1", "A3", "B1", "B3"].every((id) => out.some((o) => of(o) === id)), "l.1 the other columns are still sewn");
}

// l.2
const unregister = registerSequenceCommands();
{
  const objs = ["X", "L", "Y", "Z"].map((id, i) => ({ ...satin(id, i * 5, 0, i * 5, 10, 2), thread: "k1", locked: id === "L" }));
  const doc: StitchDocument = { ...emptyDoc(), threads: [RED], objects: objs };
  useStore.setState({ doc });
  const kept = JSON.stringify(useStore.getState().doc);
  let err: unknown = null;
  try {
    runCommand("b.reorder", { ids: ["L"], toIndex: 3 });
  } catch (e) {
    err = e;
  }
  check(err instanceof CommandError && err.code === "locked" && err.message === t("core.lock.title"), `l.2 b.reorder refuses to move a locked object (${err instanceof Error ? err.message : "no error"})`);
  check(JSON.stringify(useStore.getState().doc) === kept, "l.2 the design unchanged");
  let err2: unknown = null;
  try {
    runCommand("b.reorder", { ids: ["X", "L"], toIndex: 2 });
  } catch (e) {
    err2 = e;
  }
  check(err2 instanceof CommandError && err2.code === "locked", "l.2 nor in a group of moved objects");
  check(!lockedMoved(doc, ["L"], 1), "l.2 a locked object dropped in its own place: nothing moves, no refusal");
  runCommand("b.reorder", { ids: ["Z"], toIndex: 0 });
  check(list(useStore.getState().doc.objects) === "Z X L Y", `l.2 the others still move around it (${list(useStore.getState().doc.objects)})`);
}

// l.3
{
  const objs = ["P", "Q"].map((id, i) => ({ ...satin(id, i * 5, 0, i * 5, 10, 2), thread: "k1", locked: id === "Q" }));
  const doc: StitchDocument = { ...emptyDoc(), threads: [RED], objects: objs };
  useStore.setState({ doc, selection: ["P", "Q"] });
  const q = JSON.stringify(objs[1]);
  useStore.getState().updateStitch(["P", "Q"], { type: "running" } as never);
  const after = useStore.getState().doc.objects;
  check(JSON.stringify(after.find((o) => o.id === "Q")) === q && after.find((o) => o.id === "P")!.stitch.type === "running", "l.3 the stitch settings change P, not the locked Q");
  useStore.setState({ selection: ["P", "Q"] });
  useStore.getState().deleteSelection();
  check(list(useStore.getState().doc.objects) === "Q", `l.3 «Elimina» keeps the locked object (${list(useStore.getState().doc.objects)})`);
}
unregister?.();

// l.4
{
  const src = (f: string) => readFileSync(path.join(process.cwd(), "src", f), "utf8");
  check(/if \(!o\.visible \|\| o\.locked\) continue;/.test(src("canvas/Canvas.tsx")), "l.4 the canvas does not pick a locked object");
  const panel = src("nova/sequence/SequencePanel.tsx");
  check(panel.includes("if (locked || h.locked(r)) return void e.preventDefault();") && panel.includes('if (g.locked === "all") return void e.preventDefault();'), "l.4 the Sequence does not drag a locked row or group");
  // module m, B96: the lock has three states; its tip says what the state it is in does (b.opt.*, the approved screen)
  check(panel.includes("title={t(`b.opt.${opt}`)}"), "l.4 a locked row's lock says what the lock does");
  check((it as Record<string, string>)["core.lock.title"] === "Bloccato: non si sposta e non si modifica. Per cambiarlo, sbloccalo nella Sequenza", "l.4 the text of the refusal (rev 2208; B200: the lock's tip is b.opt.locked now)");
}

done("lucchetto (PR 5)");
