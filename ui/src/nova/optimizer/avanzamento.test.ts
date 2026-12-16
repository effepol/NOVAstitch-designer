// Module r, rev 2208–2209 (agreed with module 0): the progress of «Ottimizza disegno» for 0's «Ottimizzazione in
// corso» window.
// - av.1 the sender: inside one phase at most one every 100 ms, a new phase always; the whole share never goes back
//   (a phase seen again sends no lower total); done and total within 0–1;
// - av.2 on a design of two threads: the phases in order read → order → links → check, each at least once; order
//   thread by thread ({ index, of: 2 }), a new thread sent at once; the total never goes back; the last one is «check», done 1, total 0.98
//   (module 0 signals «apply»);
// - av.3 the same design with and without onProgress: the same objects (the progress changes nothing).
import { check, done } from "../core/testkit";
import type { StitchDocument } from "../../types";
import { emptyDoc } from "../../store";
import { satin } from "../font-creator/fontkit";
import { StitchEngine } from "../../wasm/pkg/filum_wasm";
import { stradaAAnswer, type StradaAEngine } from "./stradaAEngine";
import { progressSender, type StradaAProgress } from "./stradaA";

{
  let clock = 0;
  const got: StradaAProgress[] = [];
  const send = progressSender((p) => got.push(p), 100, () => clock);
  send("read", 0); clock = 50; send("read", 1); clock = 60; send("order", 0.5, { index: 1, of: 2 }); clock = 100; send("order", 0.6);
  clock = 200; send("order", 0.7); clock = 210; send("read", 0); clock = 400; send("check", 2);
  const t = got.map((p) => `${p.phase}:${p.total.toFixed(3)}`).join(" ");
  check(t === "read:0.000 order:0.400 order:0.540 read:0.540 check:0.980" && got.every((p, i) => p.done >= 0 && p.done <= 1 && (!i || p.total >= got[i - 1].total)) && got[1].thread?.of === 2,
    `av.1 the sender: throttled in a phase, a new phase always, never back (${t})`);
}

const eng = new StitchEngine() as unknown as StradaAEngine;
const T = (id: string) => ({ id, name: id, color: "#000000", brand: "", code: "" });
const doc: StitchDocument = { ...emptyDoc(), threads: [T("k1"), T("k2")], objects: [
  { ...satin("A", 0, 0, 10, 0, 2), thread: "k1" }, { ...satin("B", 0, 5, 10, 5, 2), thread: "k1" }, { ...satin("C", 20, 0, 30, 0, 2), thread: "k1" },
  { ...satin("D", 0, 10, 10, 10, 2), thread: "k2" }, { ...satin("E", 20, 10, 30, 10, 2), thread: "k2" },
] } as StitchDocument;
const P = { rounds: 20, tries: 20 };
const seen: StradaAProgress[] = [];
const a = stradaAAnswer(eng, { doc, params: { ...P, onProgress: (p) => seen.push(p) } });
const phases = seen.map((p) => p.phase).filter((ph, i, l) => !i || l[i - 1] !== ph);
const last = seen[seen.length - 1];
const back = seen.findIndex((p, i) => i > 0 && p.total < seen[i - 1].total - 1e-12);
check(phases.join(" ") === "read order links check" && back < 0 && last.phase === "check" && last.done === 1 && Math.abs(last.total - 0.98) < 1e-12 && seen.some((p) => p.phase === "order" && p.thread?.of === 2 && p.thread.index === 2),
  `av.2 phases ${phases.join(" → ")}; ${seen.length} messages; never back${back < 0 ? "" : ` (at ${back})`}; last ${last.phase} ${last.done} ${last.total}`);
const b = stradaAAnswer(eng, { doc, params: P });
check(JSON.stringify(a.doc.objects) === JSON.stringify(b.doc.objects), `av.3 the same objects with and without onProgress (${a.doc.objects.length})`);

done("r avanzamento");
