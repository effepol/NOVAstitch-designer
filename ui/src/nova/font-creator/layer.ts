// Module k (Font Creator): what the canvas shows around an open cell, as a
// canvas layer: the guides, the loaded outline (a reference: never an object,
// never sewn or exported), the cell's label in the top right corner (the
// cell's, not the glyph's: test k.2) and the two side margins, which the user
// drags (they make horiz_adv_x). Nothing of it is part of the design.

import "./texts";
import { t } from "../core/i18n";
import { redrawCanvas, type CanvasLayerEntry, type LayerInfo } from "../core/registry";
import { useStore } from "../../store";
import { cellFrame, cellLines } from "./cell";
import { guideLabel } from "./guides";
import { inkBounds, marginsOf, r3 } from "./glyphs";
import { glyphOf } from "./model";
import { changeFont, openDivided, session } from "./session";
import { marksOf, type Divided, type Marks } from "./recipe/marks";

const css = (name: string, fallback: string) => (globalThis.document ? getComputedStyle(document.documentElement).getPropertyValue(name).trim() : "") || fallback;

/** The open glyph's ink in the cell, and where its margins are (mm of the cell). */
function marginLines(): { left: number; right: number; top: number; bottom: number } | null {
  const s = session();
  if (!s.editing) return null;
  const b = inkBounds(useStore.getState().doc.objects);
  if (!b) return null;
  const m = marginsOf(s.font, s.editing);
  const c = cellFrame(s.font);
  return { left: b.x - m.left, right: b.x + b.w + m.right, top: 0, bottom: c.h };
}

// NOVAstitch (module q, B123): where a column is divided, and the order of the pieces: only to look at
const marks = new WeakMap<Divided, Marks>();
const MARK = "#0b57d0";
function drawMarks(ctx: CanvasRenderingContext2D, d: Divided, px: number): void {
  let m = marks.get(d);
  if (!m) marks.set(d, (m = marksOf(d)));
  ctx.save();
  ctx.lineCap = "round";
  for (const [a, b] of m.joints)
    for (const [colour, width, dash] of [["#fff", 5, []], [MARK, 2.5, [6 * px, 5 * px]]] as [string, number, number[]][]) {
      ctx.strokeStyle = colour;
      ctx.lineWidth = width * px;
      ctx.setLineDash(dash);
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
      ctx.stroke();
    }
  ctx.setLineDash([]);
  ctx.font = `bold ${12 * px}px sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineWidth = 1.8 * px;
  m.numbers.forEach(([x, y], i) => {
    ctx.beginPath();
    ctx.arc(x, y, 10 * px, 0, 2 * Math.PI);
    ctx.fillStyle = "#fff";
    ctx.fill();
    ctx.strokeStyle = MARK;
    ctx.stroke();
    ctx.fillStyle = MARK;
    ctx.fillText(String(i + 1), x, y + 0.5 * px);
  });
  ctx.restore();
}

export function drawCell(ctx: CanvasRenderingContext2D, info: LayerInfo): void {
  const s = session();
  if (!s.editing) return;
  const f = s.font;
  const c = cellFrame(f);
  const px = 1 / (info.scale || 1);
  const grey = info.dark ? "rgba(255,255,255,0.45)" : "rgba(0,0,0,0.4)";
  const accent = css("--accent", "#cc1219");
  ctx.save();
  // the guides
  ctx.font = `${10 * px}px sans-serif`;
  ctx.textBaseline = "bottom";
  for (const l of cellLines(f)) {
    ctx.beginPath();
    ctx.setLineDash(l.kind === "minor" ? [3 * px, 3 * px] : []);
    ctx.strokeStyle = l.id === "baseline" ? accent : grey;
    ctx.lineWidth = (l.id === "baseline" ? 1.5 : 1) * px;
    ctx.moveTo(0, l.y);
    ctx.lineTo(c.w, l.y);
    ctx.stroke();
    if (l.kind === "main") {
      ctx.fillStyle = l.id === "baseline" ? accent : grey;
      ctx.fillText(l.id === "baseline" ? t("k.cell.baseline") : guideLabel(l.id), 2 * px, l.y - 1 * px);
    }
  }
  ctx.setLineDash([]);
  // the loaded outline: a reference
  const ref = glyphOf(f, s.editing).reference;
  if (ref.length && typeof Path2D !== "undefined") {
    ctx.save();
    ctx.translate(c.ox, c.oy);
    ctx.strokeStyle = info.dark ? "rgba(120,180,255,0.8)" : "rgba(0,80,200,0.6)";
    ctx.lineWidth = 1.2 * px;
    ctx.setLineDash([4 * px, 2 * px]);
    for (const d of ref) ctx.stroke(new Path2D(d));
    ctx.restore();
  }
  // the side margins
  const m = marginLines();
  if (m) {
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.5 * px;
    ctx.setLineDash([6 * px, 3 * px]);
    for (const x of [m.left, m.right]) {
      ctx.beginPath();
      ctx.moveTo(x, m.top);
      ctx.lineTo(x, m.bottom);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }
  const divided = openDivided();
  if (divided) {
    ctx.save();
    ctx.translate(c.ox, c.oy);
    drawMarks(ctx, divided, px);
    ctx.restore();
  }
  // the cell's label: its character, top right (not part of the glyph)
  ctx.fillStyle = info.dark ? "rgba(255,255,255,0.25)" : "rgba(0,0,0,0.22)";
  ctx.font = `bold ${Math.min(8, c.h / 5)}px sans-serif`;
  ctx.textAlign = "right";
  ctx.textBaseline = "top";
  ctx.fillText(s.editing, c.w - 1, 1);
  ctx.restore();
}

let dragging: "left" | "right" | null = null;

const near = (p: [number, number], tol: number): "left" | "right" | null => {
  const m = marginLines();
  if (!m) return null;
  if (Math.abs(p[0] - m.left) <= tol) return "left";
  if (Math.abs(p[0] - m.right) <= tol) return "right";
  return null;
};

export const cellLayer: Omit<CanvasLayerEntry, "id" | "module"> = {
  z: "over",
  draw: drawCell,
  visible: () => session().editing !== null,
  hit: (p, info) => near(p, info.tol) !== null,
  onDrag: (e) => {
    const s = session();
    if (!s.editing) return false;
    if (e.kind === "start") {
      dragging = near(e.p, e.info.tol);
      return dragging !== null;
    }
    if (!dragging) return false;
    const b = inkBounds(useStore.getState().doc.objects);
    if (!b) return false;
    const ch = s.editing;
    const m = marginsOf(s.font, ch);
    const next = dragging === "left" ? { ...m, left: r3(Math.max(-5, b.x - e.p[0])) } : { ...m, right: r3(Math.max(-5, e.p[0] - b.x - b.w)) };
    changeFont((f) => ({ ...f, glyphs: { ...f.glyphs, [ch]: { ...glyphOf(f, ch), margins: next } } }));
    if (e.kind === "end") dragging = null;
    redrawCanvas();
    return true;
  },
};
