// Module r: passages of no length (rev 2253 point 5, rev 2261/2264). Two single-line satins side by side, 2 mm apart
// (the decision-maker's «basicissimo», its objects as drawn): the route ended the first column's visit where its only
// passage began, and `line` (postman.ts) made of it a passage with two identical nodes.
// - pv.1 no passage of the optimized design has all its nodes at one point;
// - pv.2 the result is applied as before: one trim, the same message's numbers (the engine's plan does not change: the
//   passage had no stitch).

import { check, done } from "../core/testkit";
import type { StitchDocument } from "../../types";
import { emptyDoc } from "../../store";
import { readFileSync } from "node:fs";
import path from "node:path";
import { initSync, StitchEngine } from "../../wasm/pkg/filum_wasm";
import { stradaAAnswer, type StradaAEngine } from "./stradaAEngine";
import { PROGRAM_SEARCH } from "./params";

initSync({ module: readFileSync(path.resolve(process.cwd(), "src/wasm/pkg/filum_wasm_bg.wasm")) });
const eng = new StitchEngine() as unknown as StradaAEngine;
const RED = { id: "tmxrhue9ri626yt", name: "Cherry", color: "#cc0000", brand: "", code: "" };
const doc: StitchDocument = { ...emptyDoc(), fabric: "cotton", threads: [RED], objects: [{"id": "omxrhue9ri7ro1m", "name": "Satin 1", "thread": "tmxrhue9ri626yt", "visible": true, "locked": false, "paths": [{"nodes": [{"p": [22.786458, 42.057292], "o": [23.828125, 41.927083], "i": [21.744792, 42.1875]}, {"p": [72.526042, 42.578125]}], "closed": false}], "stitch": {"type": "satin", "method": "satin", "width": 7.3, "swapRails": false, "reverse": false, "spacing": 0.4, "pullComp": 0, "pullCompPct": 0, "maxStitchLength": 0, "shortStitchInset": 0.15, "centerWalk": false, "contourUnderlay": false, "contourInset": 0.4, "zigzagUnderlay": false, "zigzagUnderlaySpacing": 3, "zigzagUnderlayInset": 0.2, "underlayAuto": false}, "trimAfter": false, "stopAfter": false}, {"id": "omxrhuh4ii8ikqm", "name": "Satin 2", "thread": "tmxrhue9ri626yt", "visible": true, "locked": false, "paths": [{"nodes": [{"p": [36.197917, 51.432292], "o": [37.239583, 51.432292], "i": [35.15625, 51.432292]}, {"p": [81.380208, 50.520833]}], "closed": false}], "stitch": {"type": "satin", "method": "satin", "width": 7.3, "swapRails": false, "reverse": false, "spacing": 0.4, "pullComp": 0, "pullCompPct": 0, "maxStitchLength": 0, "shortStitchInset": 0.15, "centerWalk": false, "contourUnderlay": false, "contourInset": 0.4, "zigzagUnderlay": false, "zigzagUnderlaySpacing": 3, "zigzagUnderlayInset": 0.2, "underlayAuto": false}, "trimAfter": false, "stopAfter": false}] as StitchDocument["objects"] };

const a = stradaAAnswer(eng, { doc, params: PROGRAM_SEARCH });
const empty = a.doc.objects.filter((o) => /-rp\d+$/.test(o.id) && o.paths[0].nodes.every((n) => Math.hypot(n.p[0] - o.paths[0].nodes[0].p[0], n.p[1] - o.paths[0].nodes[0].p[1]) < 1e-9));
check(empty.length === 0, `pv.1 no passage of no length (${a.doc.objects.map((o) => `${o.id.slice(-6)}:${o.paths[0].nodes.length}`).join(" ")})`);
check(a.report.verdict.keep === "after" && a.report.after.trims === 1, `pv.2 applied, one trim (${JSON.stringify(a.report.verdict)} ${JSON.stringify(a.report.after)})`);
// pv.3 (rev 2278 point 2): the passage after one that went starts where it is written: its S is its first node, so the
// engine ends the visit towards it (linked_ends) and does not sew the passage backwards
const started = a.doc.objects.filter((o) => /-rp\d+$/.test(o.id) && o.start);
check(started.length > 0 && started.every((o) => Math.hypot(o.start![0] - o.paths[0].nodes[0].p[0], o.start![1] - o.paths[0].nodes[0].p[1]) < 1e-9), `pv.3 S of the next passage on its first node (${started.map((o) => o.id.slice(-6)).join(" ")})`);
done("passaggiVuoti");
