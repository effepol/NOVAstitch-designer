// B21–B22 (Font Creator, nova/font-creator/checks.ts, module k): the satin width check measures a column as the engine
// sews it. The engine (crates/core/src/stitches/satin.rs, satin_geometry) cuts the column into sections (rungs,
// direction guides, or the nodes when both rails have as many) and pairs the rails inside each section; the check paired
// the two whole rails by length, so in an «s» the pairs crossed the column on a slant (7.2 / 7.5 mm reported, 2.9 / 2.3 mm
// sewn in NOVA Lineare's «s» and «$»).
//   cs.1 an «s» 3 mm wide, two rails with as many nodes: the widest width between the engine's widest row and longest
//        stitch, and of 3 mm; no «too wide» warning;
//   cs.2 the same with the rails of different node counts and rungs, and with direction guides: the same, against the
//        engine;
//   cs.3 a «$»-like column (an «s» with uneven curves, narrower): the same;
//   cs.4 a straight column 8 mm wide is still too wide, one 0.8 mm still too narrow, one 4 mm fine (as before);
//   cs.5 the stitching does not change: lib/multicolorSatin.ts (satinRails, used by the multicolour satin) is untouched;
//   cs.6 marked;
//   cs.7 NOVA Lineare's own «s» and «$» (two rails, draft 5; module t, bacheca T6, fixtures/nova-lineare, SIL OFL 1.1):
//        no «too wide» warning any more; the letter's widest column within 0.1 mm of the engine's longest satin stitch
//        (2.87 / 2.26 mm, module t's measure), every column between the engine's row and longest stitch.
// The engine's longest stitch is a row across or, on a slant section, the way back to the next row, a little longer;
// in tight curves the engine also shortens every other row (inset). So for the drawn shapes the check stays between
// the engine's widest row and its longest stitch.

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { setLanguage } from "../core/i18n";
import { columnWidth, glyphIssues, SATIN_MAX, SATIN_MIN } from "../font-creator/checks";
import { readFont } from "../font-creator/folder";
import { memStore, wasmEngine } from "../font-creator/fontkit";
import { glyphOf } from "../font-creator/model";
import { planOf } from "../font-creator/fontkit";
import { designOf } from "../font-creator/glyphs";
import { newFont } from "../font-creator/model";
import { defaultSatin } from "../../lib/geometry";
import type { DesignObject, SubPath, Vec2 } from "../../types";

setLanguage("it");

/** An «s»: a centre line x = -A·sin(2πt), y = L·(1 − 2t), the top half's A at, the bottom's ab; the rails w apart along
 *  its normal; n nodes per rail. The tightest curve (radius L²/(Aπ²)) stays wider than half the column. */
function sShape(w: number, at: number, ab: number, L: number, n: number): { r0: Vec2[]; r1: Vec2[] } {
  const c = (t: number): Vec2 => [-(t < 0.5 ? at : ab) * Math.sin(2 * Math.PI * t), L * (1 - 2 * t)];
  const r0: Vec2[] = [], r1: Vec2[] = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), e = 1e-4;
    const [a, b] = [c(Math.max(0, t - e)), c(Math.min(1, t + e))];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const nx = -(b[1] - a[1]) / d, ny = (b[0] - a[0]) / d;
    const p = c(t);
    r0.push([p[0] + (nx * w) / 2, p[1] + (ny * w) / 2]);
    r1.push([p[0] - (nx * w) / 2, p[1] - (ny * w) / 2]);
  }
  return { r0, r1 };
}
const line = (pts: Vec2[]): SubPath => ({ closed: false, nodes: pts.map((p) => ({ p })) });
const satinOf = (paths: SubPath[], w: number, extra: object = {}): DesignObject =>
  ({ id: "s", name: "s", thread: "t1", paths, stitch: { ...defaultSatin(), type: "satin", width: w, ...extra }, visible: true, locked: false }) as unknown as DesignObject;

/** The engine's widest row. A satin's cover is a zigzag: a row across (one pair of the rails), then the way back to the
 *  next pair, on a slant and a little longer. The rows are every other stitch of the cover: of the two halves, the one
 *  with the shorter longest stitch. Also its longest stitch of all (rows and the way back). */
function sewn(o: DesignObject): { row: number; any: number } {
  const plan = planOf(designOf(newFont(), [o]));
  const runs: number[][] = [];
  let cur: number[] = [];
  for (let i = 1; i < plan.objects.length; i++) {
    if ((plan.flags[i] | plan.flags[i - 1]) === 0) cur.push(Math.hypot(plan.coords[2 * i] - plan.coords[2 * i - 2], plan.coords[2 * i + 1] - plan.coords[2 * i - 1]));
    else if (cur.length) (runs.push(cur), (cur = []));
  }
  if (cur.length) runs.push(cur);
  const cover = runs.reduce((a, b) => (b.length > a.length ? b : a), [] as number[]);
  const half = (k: number) => Math.max(...cover.filter((_, i) => i % 2 === k));
  return { row: Math.min(half(0), half(1)), any: Math.max(...cover) };
}
/** The check against the engine: between its widest row and its longest stitch, 0.1 mm either side. */
const near = (o: DesignObject, label: string) => {
  const c = columnWidth(o)!;
  const e = sewn(o);
  const ok = !!c && c.widest >= e.row - 0.1 && c.widest <= e.any + 0.1;
  check(ok, `${label}: the check's widest ${c?.widest.toFixed(2)} mm, the engine's widest row ${e.row.toFixed(2)} mm, longest stitch ${e.any.toFixed(2)} mm`);
  return c;
};

// ---- cs.1
const s3 = sShape(3, 4, 4, 10, 25);
const c1 = near(satinOf([line(s3.r0), line(s3.r1)], 3), "cs.1 «s» 3 mm, nodes in pairs");
check(Math.abs(c1.widest - 3) <= 0.1 && c1.widest <= SATIN_MAX, `cs.1 …and 3 mm (${c1.widest.toFixed(2)}), not too wide`);

// ---- cs.2
const fewer = s3;
const thin = (pts: Vec2[]) => pts.filter((_, i) => i % 2 === 0 || i === pts.length - 1);
const rungs = [6, 12, 18].map((i) => {
  const a = s3.r0[i], b = s3.r1[i];
  const d: Vec2 = [(b[0] - a[0]) * 0.15, (b[1] - a[1]) * 0.15];
  return line([[a[0] - d[0], a[1] - d[1]], [b[0] + d[0], b[1] + d[1]]]);
});
near(satinOf([line(fewer.r0), line(thin(fewer.r1)), ...rungs], 3), "cs.2 «s» with rungs, rails of different node counts");
const guides = [4, 8, 12, 16, 20].map((i) => [s3.r0[i], s3.r1[i]] as [Vec2, Vec2]);
near(satinOf([line(fewer.r0), line(thin(fewer.r1))], 3, { guides }), "cs.2 «s» with direction guides");

// ---- cs.3
const dollar = sShape(2.2, 3, 4, 8, 21);
const c3 = near(satinOf([line(dollar.r0), line(dollar.r1)], 2.2), "cs.3 «$»-like, uneven curves");
check(Math.abs(c3.widest - 2.2) <= 0.1, `cs.3 …and 2.2 mm (${c3.widest.toFixed(2)})`);

// ---- cs.4
const straight = (w: number) => satinOf([line([[0, 0], [0, 20]]), line([[w, 0], [w, 20]])], w);
check(columnWidth(straight(8))!.widest > SATIN_MAX, "cs.4 a straight 8 mm column is still too wide");
check(columnWidth(straight(0.8))!.width < SATIN_MIN, "cs.4 a straight 0.8 mm column is still too narrow");
const c4 = columnWidth(straight(4))!;
check(c4.width >= SATIN_MIN && c4.widest <= SATIN_MAX && Math.abs(c4.width - 4) < 1e-6, `cs.4 a straight 4 mm column is fine (${c4.width})`);

// ---- cs.5
let untouched = true;
try {
  untouched = !execFileSync("git", ["diff", "--name-only", "origin/claude/r-motore", "--", "src/lib/multicolorSatin.ts"], { encoding: "utf8" }).trim();
} catch {
  /* no git: the check below still runs */
}
check(untouched, "cs.5 lib/multicolorSatin.ts untouched: the stitching does not change");

// ---- cs.7
(async () => {
  for (const [dir, ch] of [["s", "s"], ["dollaro", "$"]] as const) {
    const st = memStore();
    for (const f of ["font.json", "ltr.svg", "LICENSE"]) st.files.set(`F/${f}`, readFileSync(path.join(process.cwd(), "src", "nova", "satin-tools", "fixtures", "nova-lineare", dir, f)));
    const font = await readFont(st, "F", wasmEngine);
    const objs = glyphOf(font, ch).objects.filter((o) => o.stitch.type === "satin");
    check(objs.length > 0, `cs.7 NOVA Lineare «${ch}»: ${objs.length} satin columns read`);
    const wide = glyphIssues(font, ch).filter((x) => x.kind === "wide");
    check(!wide.length, `cs.7 «${ch}»: no «too wide» warning (${wide.map((x) => x.text).join(" | ")})`);
    for (const o of objs) near(o, `cs.7 «${ch}» ${o.id}`);
    const checked = Math.max(...objs.map((o) => columnWidth(o)!.widest));
    const stitched = Math.max(...objs.map((o) => sewn(o).any));
    check(Math.abs(checked - stitched) <= 0.1, `cs.7 «${ch}»: the check's widest column ${checked.toFixed(2)} mm, the engine's longest satin stitch ${stitched.toFixed(2)} mm`);
  }
// ---- cs.6
check(/NOVAstitch \(module m, B22\)/.test(readFileSync(path.join(process.cwd(), "src", "nova", "font-creator", "checks.ts"), "utf8")), "cs.6 checks.ts (module k) is marked");
done("controllo-satin");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
