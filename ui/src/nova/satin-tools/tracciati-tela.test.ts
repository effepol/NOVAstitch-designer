// Tracciati senza punto sulla tela (rev 2343, decisione del decisore): every «none» object is drawn as a vector line
// (its outline, in its colour), with at most a light veil inside the closed ones, whatever nova.suggested says, so
// artwork and embroidery tell apart at a glance. An open path is never filled.
//   tt.1 a closed tracciato: a light veil (alpha ≤ 0.1) inside, then its outline in its colour, full alpha;
//   tt.2 an open tracciato: only its line, nothing filled;
//   tt.3 the same with any suggested stitch (satin, running, fill);
//   tt.4 the canvas draws «none» through it (canvas/render.ts, marked).

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import type { DesignObject, SubPath, Vec2 } from "../../types";

type Op = { op: string; alpha: number; style: string; width: number; closed: number; open: number };
const ops: Op[] = [];
class FakePath {
  closed = 0;
  open = 0;
  moveTo() {}
  lineTo() {}
  bezierCurveTo() {}
  closePath() {
    this.closed++;
  }
}
(globalThis as unknown as { Path2D: unknown }).Path2D = FakePath;
const ctx = {
  globalAlpha: 1,
  fillStyle: "",
  strokeStyle: "",
  lineWidth: 1,
  save() {},
  restore() {},
  fill(p: FakePath) {
    ops.push({ op: "fill", alpha: this.globalAlpha, style: this.fillStyle, width: this.lineWidth, closed: p.closed, open: 0 });
  },
  stroke() {
    ops.push({ op: "stroke", alpha: this.globalAlpha, style: this.strokeStyle, width: this.lineWidth, closed: 0, open: 0 });
  },
} as unknown as CanvasRenderingContext2D;

const { drawTracciato } = await import("./tracciatoDraw");

const sq = (x: number): SubPath => ({ closed: true, nodes: ([[x, 0], [x + 10, 0], [x + 10, 10], [x, 10]] as Vec2[]).map((p) => ({ p })) });
const line: SubPath = { closed: false, nodes: [{ p: [0, 20] }, { p: [30, 20] }] };
const obj = (paths: SubPath[], suggested?: DesignObject["stitch"]): DesignObject =>
  ({ id: "x", name: "x", thread: "T", visible: true, locked: false, paths, stitch: { type: "none" }, trimAfter: false, stopAfter: false, ...(suggested ? { nova: { suggested } } : {}) }) as DesignObject;
const run = (o: DesignObject) => {
  ops.length = 0;
  drawTracciato(ctx, o, "#2563eb", 4);
  return [...ops];
};

let r = run(obj([sq(0)]));
const fill = r.filter((x) => x.op === "fill");
const stroke = r.filter((x) => x.op === "stroke");
check(fill.length === 1 && fill[0].alpha > 0 && fill[0].alpha <= 0.1 && fill[0].closed === 1, `tt.1 closed: a light veil (${fill.map((f) => f.alpha).join()})`);
check(stroke.length === 1 && stroke[0].alpha === 1 && stroke[0].style === "#2563eb" && stroke[0].width >= 1 / 4, `tt.1 then its outline in its colour (${stroke.map((s) => `${s.style} ${s.alpha} ${s.width}`).join()})`);

r = run(obj([line]));
check(!r.some((x) => x.op === "fill") && r.filter((x) => x.op === "stroke").length === 1, `tt.2 open: only the line (${r.map((x) => x.op).join()})`);

const looks = (["satin", "running", "fill"] as const).map((type) => JSON.stringify(run(obj([sq(0), line], { type } as DesignObject["stitch"]))));
check(looks.every((l) => l === JSON.stringify(run(obj([sq(0), line]))) && l.includes("fill")), "tt.3 the same look whatever the suggested stitch");

const render = readFileSync("src/canvas/render.ts", "utf8");
const fn = render.slice(render.indexOf("function drawVectorObject"), render.indexOf("function drawVectorObject") + 1200);
check(/if \(st\.type === "none"\) return drawTracciato\(ctx, o, color, scale\);/.test(fn) && /NOVAstitch \(module m, rev 2343\)/.test(fn) && !/st\.type === "fill" \|\| st\.type === "none"/.test(render), "tt.4 the canvas draws «none» through it (marked)");

done("tracciati sulla tela");
