// Rev 2597 (human decision-maker): an open running line sewn an even number of times ends where it begins (the engine
// goes over it and comes back): the route leaves it from there, never from its other end. Before, the route believed the
// thread at the far end and the engine sewed straight back over the line.
import { check, done } from "../core/testkit";
import { emptyDoc } from "../../store";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { planOf } from "../font-creator/fontkit";
import { endsWhereItBegins } from "./doc";
import { optimizerEngine } from "./optimizerEngine";
import { stradaAAnswer } from "./stradaAEngine";

const line = (id: string, repeats: number, pts: Vec2[], more: Record<string, unknown> = {}): DesignObject =>
  ({ id, name: id, thread: "t1", visible: true, locked: false, trimAfter: false, stopAfter: false, paths: [{ closed: false, nodes: pts.map((p) => ({ p })) }], stitch: { type: "running", length: 2.5, repeats }, ...more }) as unknown as DesignObject;
const docOf = (objects: DesignObject[]): StitchDocument => ({ ...emptyDoc(), threads: [{ id: "t1", name: "", color: "#000000", brand: "", code: "" }], objects }) as unknown as StitchDocument;
/** The first and last needle point the engine sews of an object. */
const endsOf = (doc: StitchDocument, id: string): [Vec2, Vec2] => {
  const p = planOf(doc), q: Vec2[] = [];
  for (let i = 0; i < p.flags.length; i++) if (!(p.flags[i] & 31) && doc.objects[p.objects[i]].id === id) q.push([p.coords[2 * i], p.coords[2 * i + 1]]);
  return [q[0], q[q.length - 1]];
};
const three = (r: number) => docOf([line("a", r, [[0, 0], [20, 0]]), line("b", 1, [[40, 5], [0, 2]]), line("c", 1, [[21, 0], [21, 20]])]);

// rp.1 the rule says what the engine sews: 1 to 4 passes
{
  for (const r of [1, 2, 3, 4]) {
    const doc = docOf([line("a", r, [[0, 0], [20, 0]])]), [s, e] = endsOf(doc, "a");
    const same = Math.hypot(s[0] - e[0], s[1] - e[1]) < 0.01;
    check(endsWhereItBegins(doc.objects[0]) === same, `${r} passes: the rule ${endsWhereItBegins(doc.objects[0])}, the engine ${same}`);
  }
}
// rp.2 a manual line, a closed line, a triple line sewn once: not
{
  const m = { ...line("m", 2, [[0, 0], [20, 0]]), stitch: { type: "manual", repeats: 2 } } as unknown as DesignObject;
  const c = line("c", 2, [[0, 0], [20, 0], [10, 10]]);
  c.paths[0].closed = true;
  const t = { ...line("t", 1, [[0, 0], [20, 0]]), stitch: { type: "running", length: 2.5, repeats: 1, beanRepeats: 2 } } as unknown as DesignObject;
  for (const o of [m, c, t]) check(!endsWhereItBegins(o), `${o.id} does not`);
}
const eng = optimizerEngine();
// rp.3 three lines, the first sewn 1, 2, 3 or 4 times: the same thread in sight on the engine's plan
{
  for (const r of [1, 2, 3, 4]) {
    const a = stradaAAnswer(eng, { doc: three(r) });
    const { sight, trims } = a.report.after;
    check(Math.abs(sight - 3) < 0.05 && trims === 1, `${r} passes: ${sight} mm in sight, ${trims} trims`);
  }
}

done("ripetizioniPari");
