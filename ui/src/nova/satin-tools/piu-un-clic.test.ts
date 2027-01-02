// Module m, B189.4 (the human decision-maker, 30/12): the «+» offered on a red piece (a piece that is no column) is a cut
// after which that piece is no longer red: one click. Before, the shortest chord was offered without trying it: on the
// «k» without the cut between arm and leg it ran across the leg, the piece stayed red, a second «+» was needed.
//   pu.1 the «k» of the 1.0 example (w's, 30/12) without one of its two cuts, either: one red piece, a cut offered; with
//        it, no red piece.

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { initSync } from "../../wasm/pkg/filum_wasm";
import { emptyDoc } from "../../store";
import type { DesignObject, StitchDocument } from "../../types";
import { planSplit } from "./split";
import { shape } from "./fixtures";
import type { Line } from "./split";
import type { Vec2 } from "../../types";
import "./texts";

initSync({ module: readFileSync(path.join(process.cwd(), "src", "wasm", "pkg", "filum_wasm_bg.wasm")) });
const K_OUT: Vec2[] = [[32, 85], [42, 85], [42, 60], [52, 50], [64.5, 85], [77, 85], [62, 40], [72, 30], [64.5, 25], [42, 47.5], [42, 15], [32, 15]];
const K_CUTS: Line[] = [[[42, 60], [42, 47.5]], [[52, 50], [62, 40]]];
const doc: StitchDocument = { ...emptyDoc(), threads: [{ id: "T1", name: "Nero", color: "#060606", brand: "", code: "" }], objects: [{ ...shape("k", [K_OUT]), thread: "T1" } as DesignObject] };
for (const drop of [0, 1]) {
  const cuts = K_CUTS.filter((_, k) => k !== drop);
  const before = planSplit(doc, { id: "k", cuts, directions: [], piecesOnly: true });
  const offer = before?.blocked[0]?.cut;
  const after = offer ? planSplit(doc, { id: "k", cuts: [...cuts, offer], directions: [], piecesOnly: true }) : null;
  check(!!before && before.blocked.length === 1 && !!offer && !!after && after.blocked.length === 0, `pu.1 the «k» without cut ${drop + 1}: one red piece, and with the cut offered none (${before?.blocked.length} red, after ${after?.blocked.length})`);
}
done("Il «+» di un pezzo rosso lo risolve al primo clic (B189.4)");
