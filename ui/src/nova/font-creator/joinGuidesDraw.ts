// NOVAstitch (module m, B114, B158–B160): the join guides drawn in the open cell (layer.ts): the two marks of the font
// at the letter's side margins, the high one for the letters that end high, the neighbours in transparency at their
// distance, and the letter's own stroke where it touches, with its degrees and the mark's: grey, orange when it is an
// elbow (5° or more off the mark, B161).
// A mark is dragged up and down to move it for the whole font. Nothing of it is part of the design.

import { useStore } from "../../store";
import type { LayerInfo } from "../core/registry";
import type { DesignObject, Vec2 } from "../../types";
import { cellFrame } from "./cell";
import { guideValue } from "./guides";
import { inkBounds, marginsOf } from "./glyphs";
import { arriveMark, fillShapes, highExitOf, isElbow, isLowercase, joinsOf, leaveMark, sideStroke, withJoins, type JoinMark, type JoinSide, type Joins } from "./joinGuides";
import { joinsView } from "./joinGuidesView";
import { glyphOf, type FontProject } from "./model";
import { changeFont, session } from "./session";

const BLUE = "#1e6fd9";
const ORANGE = "#e07000";
const GREY = "#8a8a8a";

interface Placed {
  /** «highArrive»: the high mark on the left of a «.alto» form. */
  side: JoinSide | "highArrive";
  mark: JoinMark;
  /** The mark's centre in the cell (mm). */
  at: Vec2;
  /** Half its length along its direction, and half its thickness (mm). */
  half: number;
  thick: number;
  /** Shown only as a reference (the high mark on a letter that leaves low). */
  faint: boolean;
}

interface Scene {
  f: FontProject;
  ch: string;
  j: Joins;
  x: number;
  oy: number;
  left: number;
  right: number | null;
  marks: Placed[];
}

/** The open cell's marks, where they are; null: no guides, no lowercase letter open, or the guides hidden. */
function scene(): Scene | null {
  const s = session();
  if (!s.editing || s.variant === "rtl" || !joinsView().show) return null;
  const f = s.font;
  const j = joinsOf(f.info);
  const { letters: high, suffix } = highExitOf(f.info);
  if (!j || !isLowercase(s.editing, suffix)) return null;
  const c = cellFrame(f);
  const x = guideValue(f.guides, "xHeight");
  const b = inkBounds(useStore.getState().doc.objects);
  const m = marginsOf(f, s.editing);
  const left = b ? b.x - m.left : c.ox;
  const right = b ? b.x + b.w + m.right : null;
  const place = (side: Placed["side"], mark: JoinMark, at: number, faint = false): Placed => ({
    side,
    mark,
    at: [at, c.oy - mark.height * x],
    half: 0.3 * x,
    thick: (mark.width * x) / 2,
    faint,
  });
  const lv = leaveMark(j, s.editing, high);
  const av = arriveMark(j, s.editing, suffix);
  const marks = [place(av.side === "high" ? "highArrive" : "arrive", av.mark, left)];
  if (right !== null) {
    marks.push(place(lv.side, lv.mark, right));
    if (j.high && lv.side !== "high") marks.push(place("high", j.high, right, true));
  }
  return { f, ch: s.editing, j, x, oy: c.oy, left, right, marks };
}

function drawMark(ctx: CanvasRenderingContext2D, p: Placed, px: number): void {
  ctx.save();
  ctx.translate(p.at[0], p.at[1]);
  ctx.rotate((-p.mark.angle * Math.PI) / 180);
  ctx.beginPath();
  ctx.rect(-p.half, -p.thick, 2 * p.half, 2 * p.thick);
  ctx.globalAlpha = p.faint ? 0.5 : 1;
  if (!p.faint) {
    ctx.fillStyle = "rgba(30,111,217,0.14)";
    ctx.fill();
  }
  ctx.setLineDash(p.faint ? [3 * px, 2 * px] : []);
  ctx.strokeStyle = BLUE;
  ctx.lineWidth = (p.faint ? 1 : 1.6) * px;
  ctx.stroke();
  ctx.setLineDash([2 * px, 2 * px]);
  ctx.beginPath();
  ctx.moveTo(-p.half * 1.5, 0);
  ctx.lineTo(p.half * 1.5, 0);
  ctx.lineWidth = 1 * px;
  ctx.stroke();
  ctx.restore();
}

function fillGhost(ctx: CanvasRenderingContext2D, objs: DesignObject[], dx: number, oy: number, color: string): void {
  ctx.save();
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = color;
  for (const sh of fillShapes(objs)) {
    if (sh.length < 3) continue;
    ctx.beginPath();
    ctx.moveTo(sh[0][0] + dx, sh[0][1] + oy);
    for (const [px, py] of sh.slice(1)) ctx.lineTo(px + dx, py + oy);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** The neighbour after a letter: its «.alto» form after one that ends high, when the font has it. */
export function nextName(f: FontProject, ch: string, next: string): string {
  const { letters, suffix } = highExitOf(f.info);
  const alto = suffix ? next + suffix : "";
  return letters.has(ch) && alto && glyphOf(f, alto).objects.length ? alto : next;
}

export function drawJoins(ctx: CanvasRenderingContext2D, info: LayerInfo, thread: string): void {
  const sc = scene();
  if (!sc) return;
  const px = 1 / (info.scale || 1);
  const v = joinsView();
  // the neighbours, at their distance: the one before ends where this one's left margin is, the one after starts at its right one
  const prev = v.prev ? glyphOf(sc.f, v.prev).objects : [];
  const pb = inkBounds(prev);
  if (pb) fillGhost(ctx, prev, sc.left - (pb.x + pb.w + marginsOf(sc.f, v.prev).right), sc.oy, thread);
  const nn = v.next ? nextName(sc.f, sc.ch, v.next) : "";
  const next = nn ? glyphOf(sc.f, nn).objects : [];
  const nb = inkBounds(next);
  if (nb && sc.right !== null) fillGhost(ctx, next, sc.right + marginsOf(sc.f, nn).left - nb.x, sc.oy, thread);
  for (const m of sc.marks) drawMark(ctx, m, px);
  // the elbow: the letter's own stroke where it touches
  const objs = useStore.getState().doc.objects;
  for (const side of ["arrive", "leave"] as const) {
    const st = sideStroke(objs, side, sc.x, sc.oy);
    const mark = side === "arrive" ? sc.marks[0] : sc.marks.find((m, i) => i > 0 && !m.faint);
    if (!st || !mark) continue;
    const a = (-st.angle * Math.PI) / 180;
    const L = 0.35 * sc.x;
    const colour = isElbow(st.angle, mark.mark.angle) ? ORANGE : GREY;
    ctx.save();
    ctx.strokeStyle = colour;
    ctx.lineWidth = 2 * px;
    ctx.beginPath();
    ctx.moveTo(st.at[0] - Math.cos(a) * L, st.at[1] - Math.sin(a) * L);
    ctx.lineTo(st.at[0] + Math.cos(a) * L, st.at[1] + Math.sin(a) * L);
    ctx.stroke();
    {
      ctx.fillStyle = colour;
      ctx.font = `${11 * px}px sans-serif`;
      ctx.textAlign = side === "arrive" ? "left" : "right";
      ctx.textBaseline = "top";
      ctx.fillText(`${Math.round(st.angle)}° / ${Math.round(mark.mark.angle)}°`, st.at[0] + (side === "arrive" ? 1 : -1) * L, st.at[1] + mark.thick + 1 * px);
    }
    ctx.restore();
  }
}

/** The mark under the pointer (cell mm); null: none. */
export function markAt(p: Vec2, tol: number): JoinSide | "highArrive" | null {
  const sc = scene();
  if (!sc) return null;
  for (const m of sc.marks) {
    if (m.faint) continue;
    const a = (m.mark.angle * Math.PI) / 180;
    const dx = p[0] - m.at[0];
    const dy = -(p[1] - m.at[1]);
    const along = dx * Math.cos(a) + dy * Math.sin(a);
    const across = -dx * Math.sin(a) + dy * Math.cos(a);
    if (Math.abs(along) <= m.half + tol && Math.abs(across) <= m.thick + tol) return m.side;
  }
  return null;
}

/** A mark dragged to p: its height for the whole font (two decimals of the x-height). */
export function dragMark(placed: JoinSide | "highArrive", p: Vec2): void {
  const side: JoinSide = placed === "highArrive" ? "high" : placed;
  const sc = scene();
  if (!sc) return;
  const h = Math.min(2, Math.max(0, Math.round(((sc.oy - p[1]) / sc.x) * 100) / 100));
  const j = sc.j;
  const next: Joins = side === "arrive" ? { ...j, arrive: { ...j.arrive, height: h } } : side === "leave" ? { ...j, leave: { ...j.leave, height: h } } : { ...j, high: { ...j.high!, height: h } };
  changeFont((f) => ({ ...f, info: withJoins(f.info, next) }));
}
