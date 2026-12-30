// Module q (B68, B69), while a lettering is edited only the shapes of its letters are shown.
//   q.150 many keys: the design does not change, then once, with the last one; one Undo step
//   q.151 finishWriting: at once, with the last key; nothing to finish: nothing changes
//   q.152 written on while the lettering is generated: that result never enters the design
//   q.153 the shapes stay until the plan of the design with the lettering is there, not one of before
//   q.154 a font that does not load: the design stays, whoever waits knows which lettering
//   q.155 moved meanwhile: the move stays, and the edit too
//   q.156 fast or slow, the same design · q.157 Undo, Redo and a command in the middle · q.158 the autosave
//   q.160 one that never ends blocks nothing: a new edit, Undo
//   q.159 what the canvas draws: no stitch of it, its shapes, the others as they are
// Uso: npm run test:match -- core/writing.test

import { readFileSync } from "node:fs";
import path from "node:path";
import { check, done } from "./testkit";
import { flushAutosave, planObjects, useStore } from "../../store";
import { createTextAt, dropWriting, finishWriting, resumeWriting, textSpec, updateText } from "../../lib/textOps";
import { currentDrafts, draftOf, WRITE_PAUSE, WRITING_KEY } from "./writing";
import { docWithShapes, planWithoutDrafts } from "./writingView";
import { finishOrRefuse, runCommandAsync } from "./commands";
import { installTextCommands } from "./textCommands";
import { finishFirst, mustWait, stuck, unfinished } from "./pendingWork";
import { lettersNotJoined, registerTextPass } from "./textPasses";
import { wireAppEngine } from "../font-creator/fontkit";
import type { PlanData } from "../../types";
import { OUR, serveOurFonts } from "../font-creator/ourFonts"; // module w (B48): our fonts in place of the Ink/Stitch ones

const g = globalThis as unknown as { fetch: (u: string) => Promise<Response> };
const f0 = g.fetch;
g.fetch = async (u: string) => (String(u).startsWith("/") ? new Response(readFileSync(path.join(process.cwd(), "public", u))) : f0(u));
serveOurFonts();
const same = (what: string, got: unknown, want: unknown) => {
  const [a, b] = [JSON.stringify(got), JSON.stringify(want)];
  check(a === b, a === b ? what : `${what}: ${a?.slice(0, 300)} instead of ${b?.slice(0, 300)}`);
};
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const S = () => useStore.getState();

(async () => {
  // the layouts counted are the ones of the writing: where the letters meet comes after (meeting.test.ts)
  let hold: Promise<void> | null = null;
  let laid: string[] = [];
  await wireAppEngine();
  installTextCommands();
  registerTextPass({ id: "q.test", module: "q", pass: async (spec, objs) => { if (!lettersNotJoined.has(spec)) return objs; laid.push(spec.content); if (hold) await hold; return objs; } });
  const group = await createTextAt([10, 40], "A", { font: OUR.base, size: 12 });
  const text = () => textSpec(group)?.content;
  laid = [];

  // --- q.150
  const past = S().past.length;
  let docs = new Set([S().doc]);
  const off = useStore.subscribe((s) => void docs.add(s.doc));
  S().checkpoint();
  const typed = ["An", "Ann", "Anna", "Anna ", "Anna M"].map((content) => updateText(group, { content }, true));
  docs = new Set([S().doc]);
  await wait(WRITE_PAUSE / 2);
  same("q.150 while writing: the design as before, the shapes with the last key", [text(), docs.size, draftOf(group)?.spec.content, (draftOf(group)?.shapes?.length ?? 0) > 4, laid], ["A", 1, "Anna M", true, []]);
  same("q.150 every edit is answered", await Promise.all(typed), [true, true, true, true, true]);
  same("q.150 …the design changes once, laid out once", [text(), docs.size, laid.filter((x) => x === "Anna M").length, laid.some((x) => x.startsWith("Ann") && x !== "Anna M")], ["Anna M", 2, 1, false]);
  same("q.150 …in one Undo step", S().past.length, past + 1);
  off();

  // --- q.151
  const still = S().doc;
  same("q.151 nothing to finish", [await finishWriting(), S().doc === still], [{ ok: true }, true]);
  const t0 = Date.now();
  void updateText(group, { content: "Marco" }, true);
  same("q.151 finished now, whole", [await finishWriting(), text(), Date.now() - t0 < WRITE_PAUSE], [{ ok: true }, "Marco", true]);

  // two at once (a save while the assistant works): laid out once, both answered
  laid = [];
  const n0 = useStore.getState().doc;
  void updateText(group, { content: "Marta" }, true);
  const two = [finishWriting(), finishWriting()];
  await wait(1);
  two.push(finishWriting());
  same("q.151 asked by three: one lettering, three answers", [await Promise.all(two), laid, S().doc !== n0], [[{ ok: true }, { ok: true }, { ok: true }], ["Marta"], true]);
  void updateText(group, { content: "Marco" }, true);
  await finishWriting();

  // --- q.152
  let go = () => {};
  hold = new Promise((r) => (go = r));
  docs = new Set([S().doc]);
  const off2 = useStore.subscribe((s) => void docs.add(s.doc));
  const first = updateText(group, { content: "Luc" }, true);
  await wait(WRITE_PAUSE + 60);
  const second = updateText(group, { content: "Luca", size: 14 }, true);
  hold = null;
  go();
  await wait(60);
  same("q.152 the one of before is thrown away", [text(), docs.size], ["Marco", 1]);
  const both = finishWriting();
  same("q.152 the last one enters, and both are answered", [await both, await first, await second, text(), textSpec(group)?.size, docs.size], [{ ok: true }, true, true, "Luca", 14, 2]);
  off2();

  // --- q.153
  same("q.153 in the design: the shapes are still there", [currentDrafts().length, draftOf(group)?.settled], [1, true]);
  const plan = {} as PlanData;
  planObjects.set(plan, []);
  useStore.setState({ plan, planning: false, planError: null });
  same("q.153 the plan of a design before: they stay", currentDrafts().length, 1);
  const mine = {} as PlanData;
  planObjects.set(mine, S().doc.objects);
  useStore.setState({ plan: mine });
  same("q.153 its own: they leave", currentDrafts().length, 0);

  // --- q.155
  const dx = 7;
  const at = textSpec(group)!.anchor;
  void updateText(group, { content: "Lucia" }, true);
  S().commit((d) => ({ ...d, objects: d.objects.map((o) => (o.text ? { ...o, paths: o.paths.map((sp) => ({ ...sp, nodes: sp.nodes.map((n) => ({ ...n, p: [n.p[0] + dx, n.p[1]] as [number, number] })) })), text: { ...o.text, anchor: [at[0] + dx, at[1]] as [number, number] } } : o)) }));
  same("q.155 moved while writing: both stay", [await finishWriting(), text(), textSpec(group)!.anchor[0]], [{ ok: true }, "Lucia", at[0] + dx]);

  // --- q.156
  const plainOf = () => JSON.stringify(S().doc.objects.map((o) => ({ ...o, id: 0, text: { ...o.text, group: 0 } })));
  const made = async (keys: string[], ms: number) => {
    S().commit((d) => ({ ...d, objects: [] }));
    const g2 = await createTextAt([10, 40], "A", { font: OUR.base, size: 12 });
    for (const content of keys) {
      void updateText(g2, { content }, true);
      if (ms) await wait(ms);
    }
    await finishWriting();
    return plainOf();
  };
  const fast = await made(["C", "Ci", "Cia", "Ciao"], 0);
  same("q.156 written fast, or slowly with a pause at each key: the same design", [(await made(["C", "Ci", "Cia", "Ciao"], WRITE_PAUSE + 80)) === fast, (await made(["Ciao"], 0)) === fast], [true, true]);

  // --- q.157
  const g3 = S().doc.objects[0].text!.group;
  const step = S().doc;
  S().checkpoint();
  void updateText(g3, { content: "Ciao a te" }, true);
  S().undo();
  await wait(300);
  same("q.157 Undo in the middle: finished, then undone", S().doc.objects === step.objects, true);
  S().redo();
  same("q.157 …Redo brings it back", textSpec(g3)?.content, "Ciao a te");
  void updateText(g3, { content: "Ciao a voi" }, true);
  const before2 = S().doc;
  await runCommandAsync("0.text.add", { content: "x", at: [0, 0] } as never).catch(() => {});
  same("q.157 a command: it finds the lettering finished", [before2 === S().doc, textSpec(g3)?.content], [false, "Ciao a voi"]);

  // --- q.158
  void updateText(g3, { content: "Doma" }, true);
  flushAutosave();
  const kept = localStorage.getItem(WRITING_KEY) ?? "";
  const nsd = JSON.stringify(S().doc);
  same("q.158 in the autosave, not in the design", [kept.includes("Doma"), nsd.includes("Doma")], [true, false]);
  dropWriting();
  same("q.158 given up: the design as it was, nothing kept", [textSpec(g3)?.content, localStorage.getItem(WRITING_KEY)], ["Ciao a voi", null]);
  localStorage.setItem(WRITING_KEY, kept);
  await resumeWriting();
  same("q.158 at the next start it is finished", textSpec(g3)?.content, "Doma");
  localStorage.setItem(WRITING_KEY, "{broken");
  await resumeWriting();
  same("q.158 a damaged one changes nothing", textSpec(g3)?.content, "Doma");

  // --- q.159
  const objs = S().doc.objects;
  const n = objs.length;
  const other = { ...objs[0], id: "other", text: undefined };
  const p1 = { flags: new Uint8Array(4), objects: Uint32Array.from([0, 1, n, 0xffffffff]), coords: new Float32Array(8) } as unknown as PlanData;
  const d1 = [{ group: g3, spec: textSpec(g3)!, shapes: [objs[0]], settled: false }];
  const doc1 = { ...S().doc, objects: [...objs, other] };
  same("q.159 the plan without its stitches, the others there", [...planWithoutDrafts(p1, doc1.objects, d1)!.hide!], [1, 1, 0, 0]);
  same("q.159 …the same one at the next key; none written: the plan itself", [planWithoutDrafts(p1, doc1.objects, [...d1]) === planWithoutDrafts(p1, doc1.objects, d1), planWithoutDrafts(p1, doc1.objects, []) === p1], [true, true]);
  same("q.159 its shapes in its place, the others stay", docWithShapes(doc1, d1).objects.map((o) => o.id), [`shape:${g3}:0`, "other"]);

  // --- q.154
  const before = S().doc;
  const bad = updateText(g3, { font: "emb:none", content: "Giulia" });
  same("q.154 it can't be made: which one, and the design as it was", [await finishWriting(), await bad, S().doc === before, currentDrafts().some((d) => !d.settled)], [{ ok: false, failed: "Giulia" }, false, true, false]);
  hold = new Promise(() => {});
  void updateText(g3, { content: "Sofia" });
  same("q.154 no answer in time", await finishWriting(300), { ok: false, failed: "Sofia" });
  // it never ends, and the person was told: nothing is blocked by it
  same("q.160 told once: only what needs the design as written still stops, at once", [stuck(), mustWait(), unfinished(), await finishFirst()], [true, false, true, false]);
  // another edit takes on what was written, and ends
  hold = null;
  void updateText(g3, { size: 15 });
  same("q.160 …a new edit is waited for again, with the text in it", [mustWait(), await finishWriting(), textSpec(g3)?.content, textSpec(g3)?.size], [true, { ok: true }, "Sofia", 15]);
  hold = new Promise(() => {});
  const was = S().doc;
  const steps = S().past.length;
  S().checkpoint();
  void updateText(g3, { content: "Elena" }, true);
  await finishWriting(100);
  S().undo();
  same("q.160 …Undo takes it away, with its step", [unfinished(), textSpec(g3)?.content, S().doc.objects === was.objects, S().past.length, currentDrafts().filter((d) => !d.settled).length], [false, "Sofia", true, steps, 0]);
  void updateText(g3, { content: "Elena" }, true);
  await finishWriting(100);
  const refused = finishOrRefuse().then(() => "done", (e: { code?: string }) => e.code);
  dropWriting();
  same("q.154 a command says it", await refused, "not_ready");
  done("writing: only the shapes");
})();
