// Module r, contract rev 2058: what strada A leaves as it is.
// f.1 a locked satin stays as drawn (not cut into visits), its object unchanged
// f.2 a satin over 3D foam (module j) the same; rev 2060: bisatin and multi-column too (the engine cannot cut them)
// f.3 a satin of one line (no two rails): rev 2058 kept it as it was; contract rev 2164–2165 (Signor Poletti, case 19)
//     takes it into the route like the others: it is cut into visits too, and A and C still go by the route
// f.4 a hidden object stays in the design, unchanged, right after what the object before it became
// f.5 with none of these the route is the same as without the new rules (the other columns still cut into visits)
// f.6 rev 2061: a fixed object stays in its place in the thread's order, the route broken there (before, first in its
//     thread): A, B locked, C → A's route, B, C's route; a locked straight-stitch line drawn after the columns stays after
//     them (f.6b: a free one goes by the route, PR 4)

import { check, done } from "../core/testkit";
import type { DesignObject, StitchDocument } from "../../types";
import { emptyDoc } from "../../store";
import { satin } from "../font-creator/fontkit";
import { StitchEngine } from "../../wasm/pkg/filum_wasm";
import { stradaAAnswer, type StradaAEngine } from "./stradaAEngine";

const eng = new StitchEngine() as unknown as StradaAEngine;
const RED = { id: "k1", name: "Rosso", color: "#cc0000", brand: "", code: "" };
const base = (): DesignObject[] => [satin("A", 0, 0, 10, 0, 2), satin("B", 10, 0, 10, 10, 2), satin("C", 0, 0, 0, 10, 2)].map((o) => ({ ...o, thread: "k1" }));
const P = { rounds: 150, tries: 400 };
const of = (o: DesignObject) => (o as { visitOf?: string }).visitOf ?? o.id;
const run = (f: (o: DesignObject) => DesignObject) => {
  const doc: StitchDocument = { ...emptyDoc(), threads: [RED], objects: base().map((o) => (o.id === "B" ? f(o) : o)) };
  const ans = stradaAAnswer(eng, { doc, params: P }) as unknown as { doc: StitchDocument; report: { verdict: { keep: string } } };
  return { doc, out: ans.doc.objects, keep: ans.report.verdict.keep };
};
const list = (l: DesignObject[]) => l.map((o) => o.id).join(" ");

for (const [n, what, f] of [
  ["f.1", "locked", (o: DesignObject) => ({ ...o, locked: true })],
  ["f.2", "over 3D foam", (o: DesignObject) => ({ ...o, stitch: { ...o.stitch, foam: { contourPasses: 1, densityFactor: 1.45, caps: true } } as DesignObject["stitch"] })],
  ["f.2", "bisatin", (o: DesignObject) => ({ ...o, stitch: { ...o.stitch, bisatin: true } as DesignObject["stitch"] })],
  ["f.2", "multi-column", (o: DesignObject) => ({ ...o, stitch: { ...o.stitch, multi: true } as DesignObject["stitch"] })],
] as const) {
  const { doc, out, keep } = run(f);
  const B = doc.objects.find((o) => o.id === "B")!;
  const bs = out.filter((o) => of(o) === "B");
  check(bs.length === 1 && JSON.stringify(bs[0]) === JSON.stringify(B), `${n} a satin ${what}: kept whole and unchanged (${list(out)})`);
  check(["A", "C"].every((id) => out.some((o) => of(o) === id && (o as { span?: unknown }).span)), `${n} the other columns still go by the route (net: ${keep})`);
}
{
  const { out, keep } = run((o) => ({ ...o, paths: [o.paths[0]] }));
  check(["A", "B", "C"].every((id) => out.some((o) => of(o) === id && (o as { span?: unknown }).span)),
    `f.3 a satin of one line enters the route like the others (rev 2164–2165), cut into visits; A and C too (${list(out)}; net: ${keep})`);
}
{
  const { doc, out } = run((o) => ({ ...o, visible: false }));
  const B = doc.objects.find((o) => o.id === "B")!;
  const i = out.findIndex((o) => o.id === "B");
  const lastA = out.map(of).lastIndexOf("A");
  check(i >= 0 && JSON.stringify(out[i]) === JSON.stringify(B), `f.4 a hidden object stays in the design, unchanged (${list(out)})`);
  check(i === lastA + 1, `f.4 right after the last visit of A, the object before it (${i} / ${lastA})`);
  const H = { ...doc, objects: [{ ...B, id: "H0" }, ...doc.objects] };
  const ans = stradaAAnswer(eng, { doc: H, params: P }) as unknown as { doc: StitchDocument };
  check(ans.doc.objects[0]?.id === "H0", `f.4 a hidden object first in the design stays first (${list(ans.doc.objects)})`);
}
{
  const { out } = run((o) => o);
  check(["A", "B", "C"].every((id) => out.some((o) => of(o) === id && (o as { span?: unknown }).span)), `f.5 without them every column is cut into visits as before (${list(out)})`);
}
{
  const { out } = run((o) => ({ ...o, locked: true }));
  const iB = out.findIndex((o) => o.id === "B");
  check(iB > 0 && out.slice(0, iB).every((o) => of(o) === "A") && out.slice(iB + 1).every((o) => of(o) === "C"), `f.6 a locked B between A and C stays between them (${list(out)})`);
  const line: DesignObject = { ...base()[0], id: "L", name: "L", stitch: { type: "running", length: 2.5, tolerance: 0.2, repeats: 1, beanRepeats: 0 } as DesignObject["stitch"], paths: [{ closed: false, nodes: [{ p: [2, 5] }, { p: [8, 5] }] }] };
  // the line locked (a fixed object): since PR 4 (rev 2164–2165) an open straight-stitch line enters the route like the
  // columns, so it is fixed only when locked; a free one goes where the route puts it (f.6b)
  const doc: StitchDocument = { ...emptyDoc(), threads: [RED], objects: [...base(), { ...line, locked: true }] };
  const o2 = (stradaAAnswer(eng, { doc, params: P }) as unknown as { doc: StitchDocument }).doc.objects;
  check(o2[o2.length - 1]?.id === "L" && o2.filter((o) => (o as { span?: unknown }).span).length >= 3, `f.6 a locked straight-stitch line drawn after the columns stays after them (${list(o2)})`);
  const free: StitchDocument = { ...emptyDoc(), threads: [RED], objects: [...base(), line] };
  const o3 = (stradaAAnswer(eng, { doc: free, params: P }) as unknown as { doc: StitchDocument }).doc.objects;
  check(o3.some((o) => of(o) === "L") && o3.filter((o) => (o as { span?: unknown }).span).length >= 3, `f.6b a free straight-stitch line goes by the route with the columns (${list(o3)})`);
}
done("r fixed and hidden objects (rev 2058)");
