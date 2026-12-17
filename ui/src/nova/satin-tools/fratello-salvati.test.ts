// The brother on groups saved without the ids of their contour underlays (rev 2251, found by module r): the 14 designs
// of the bench with a «Dividi e dirigi» group (banco-gruppi.json: each group's recipe, its shape and lines, and whether
// the file named its contour underlays). Each group is made as at Enter; where the file had no ids, the record loses
// them, as in the file. Then:
//   s.1 contourUnderlayIdsOf finds the same underlays the making named (by shape, as groupGraph);
//   s.2 the brother never loses one: each is in its answer, once, and the answer sews as many as today (or today's
//       stays: null).

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { initSync, StitchEngine } from "../../wasm/pkg/filum_wasm";
import { emptyDoc } from "../../store";
import type { DesignObject, SplitGroup, StitchDocument } from "../../types";
import type { StradaAEngine } from "../optimizer/stradaAEngine";
import { groupPlan, contourUnderlayIdsOf } from "./group";
import { brotherDoc } from "./fratello";
import { clearSplitMemory } from "./split";
import banco from "./banco-gruppi.json";
import "./texts";

initSync({ module: readFileSync(path.join(process.cwd(), "src", "wasm", "pkg", "filum_wasm_bg.wasm")) });
const eng = new StitchEngine() as unknown as StradaAEngine;

type Saved = { group: Omit<SplitGroup, "source" | "pieceIds" | "linkIds"> & { source: string }; savedIds: boolean; threads: StitchDocument["threads"]; fabric: StitchDocument["fabric"]; machine: StitchDocument["machine"] };
const B = banco as unknown as { sources: Record<string, DesignObject>; files: Record<string, Saved> };

/** The design as at Enter: the shape alone with its record, made again by the group's own recipe. */
function made(f: Saved): StitchDocument | null {
  const source = B.sources[f.group.source];
  const g = { ...f.group, source, pieceIds: [source.id], linkIds: [] } as SplitGroup;
  const doc: StitchDocument = { ...emptyDoc(), threads: f.threads, ...(f.fabric ? { fabric: f.fabric } : {}), ...(f.machine ? { machine: f.machine } : {}), objects: [source], nova: { splitGroups: [g] } } as StitchDocument;
  const p = groupPlan(doc, g);
  return p && !p.blocked.length ? p.doc : null;
}

check(Object.keys(B.files).length === 14, `the bench's 14 designs with a group (${Object.keys(B.files).length})`);
// one brother per recipe: the three files of a tribal («campo», «campo puro») with the same lines and the same ids
const tried = new Map<string, number>();
for (const [name, f] of Object.entries(B.files)) {
  clearSplitMemory();
  const d = made(f);
  check(!!d, `${name}: the group is made from its recipe`);
  if (!d) continue;
  const g0 = d.nova!.splitGroups![0];
  const named = g0.contourUnderlayIds ?? [];
  check(named.length > 0, `${name}: made, the group names its contour underlays (${named.length})`);
  // as saved: without the ids where the file had none
  const g = f.savedIds ? g0 : (({ contourUnderlayId: _a, contourUnderlayIds: _b, ...x }) => (void _a, void _b, x as SplitGroup))(g0);
  const saved: StitchDocument = { ...d, nova: { ...d.nova!, splitGroups: [g] } };
  const found = contourUnderlayIdsOf(saved, g);
  check(found.join() === named.join(), `s.1 ${name}${f.savedIds ? "" : " (saved without ids)"}: the contour underlays found (${found.length} of ${named.length})`);
  const key = JSON.stringify([f.group.cuts, f.group.rungs, f.group.start, f.group.end, f.group.source, f.savedIds]);
  if (tried.has(key)) continue;
  const b = brotherDoc(saved, g.id, eng);
  const kept = b ? named.map((id) => b.objects.filter((o) => o.id === id).length) : named.map(() => 1);
  tried.set(key, b ? b.objects.length : 0);
  check(kept.every((n) => n === 1), `s.2 ${name}: no contour underlay lost by the brother (${b ? `${d.objects.length} → ${b.objects.length} objects` : "today's stays"})`);
}

done("Fratello minore sui gruppi salvati senza gli id dei sottopunti di contorno (rev 2251)");
