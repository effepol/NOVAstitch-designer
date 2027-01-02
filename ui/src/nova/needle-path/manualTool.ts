// Module d — the «Manual» drawing tool through module 0's registry: a click is
// a penetration, Backspace takes the last off, Enter makes the object (one
// undo step), Esc drops it. While drawing: the points, the stitches in the
// active colour and, on a stitch over 12.1 mm, a warning.

import { activeThreadOf, useStore } from "../../store";
import type { Vec2 } from "../../types";
import { runCommand } from "../core/commands";
import { t } from "../core/i18n";
import { registerDrawingTool, type LayerInfo, type ToolPointerEvent } from "../core/registry";
import { ManualIcon } from "./icons";
import { DST_MAX_MM, longSegments, mm } from "./manual";
import "./texts";

export const MANUAL_TOOL = "d.manual";
const WARN = "#e8590c";

let points: Vec2[] = [];
let hover: Vec2 | null = null;

const reset = () => {
  points = [];
  hover = null;
};

/** The colour the object will get: the active thread's, else the design's first. */
function drawColour(): string {
  const s = useStore.getState();
  const id = activeThreadOf(s) ?? s.doc.threads[0]?.id;
  return s.doc.threads.find((x) => x.id === id)?.color ?? "#b3203a";
}

function onPointer(e: ToolPointerEvent): void {
  if (e.kind === "move") {
    hover = e.p;
    return;
  }
  if (e.kind === "down" && e.button === 0) points = [...points, [e.p[0], e.p[1]]];
}

function onKey(key: "Enter" | "Escape" | "Backspace"): boolean {
  if (key === "Backspace") {
    if (!points.length) return false;
    points = points.slice(0, -1);
    return true;
  }
  if (key === "Escape") {
    if (!points.length) return false;
    reset();
    return true;
  }
  // Enter
  if (points.length < 2) {
    if (points.length) useStore.getState().toast(t("d.manual.tooFew"), "info");
    return points.length > 0;
  }
  const s = useStore.getState();
  const before = new Set(s.doc.objects.map((o) => o.id));
  const thread = activeThreadOf(s) ?? undefined;
  runCommand("d.manual.create", { points, ...(thread ? { thread } : {}) });
  reset();
  const added = useStore.getState().doc.objects.filter((o) => !before.has(o.id)).map((o) => o.id);
  if (added.length) useStore.getState().select(added);
  return true;
}

function preview(ctx: CanvasRenderingContext2D, info: LayerInfo): void {
  if (!points.length) return;
  const px = 1 / info.scale;
  const colour = drawColour();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  // the stitches
  ctx.strokeStyle = colour;
  ctx.lineWidth = 1.5 * px;
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
  ctx.stroke();
  // the next stitch, to the pointer
  const last = points[points.length - 1];
  const next = hover && (hover[0] !== last[0] || hover[1] !== last[1]) ? hover : null;
  if (next) {
    ctx.setLineDash([4 * px, 3 * px]);
    ctx.lineWidth = 1 * px;
    ctx.strokeStyle = longSegments([last, next]).length ? WARN : colour;
    ctx.beginPath();
    ctx.moveTo(last[0], last[1]);
    ctx.lineTo(next[0], next[1]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // the penetrations
  for (const p of points) {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(p[0] - 3 * px, p[1] - 3 * px, 6 * px, 6 * px);
    ctx.fillStyle = colour;
    ctx.fillRect(p[0] - 2 * px, p[1] - 2 * px, 4 * px, 4 * px);
  }
  // stitches over 12.1 mm: drawn in the warning colour, with their length
  const long = longSegments(points);
  if (long.length) {
    ctx.strokeStyle = WARN;
    ctx.lineWidth = 2.5 * px;
    ctx.beginPath();
    for (const l of long) {
      ctx.moveTo(l.a[0], l.a[1]);
      ctx.lineTo(l.b[0], l.b[1]);
    }
    ctx.stroke();
    ctx.font = `600 ${12 * px}px sans-serif`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    for (const l of long) {
      const text = t("d.manual.long", { mm: mm(l.length), max: mm(DST_MAX_MM) });
      const x = (l.a[0] + l.b[0]) / 2 + 8 * px;
      const y = (l.a[1] + l.b[1]) / 2;
      const w = ctx.measureText(text).width;
      ctx.fillStyle = "rgba(255,255,255,.9)";
      ctx.fillRect(x - 3 * px, y - 9 * px, w + 6 * px, 18 * px);
      ctx.fillStyle = WARN;
      ctx.fillText(text, x, y);
    }
  }
}

/** Registers the tool; returns the function that removes it. */
export function registerManualTool(): () => void {
  return registerDrawingTool({
    id: MANUAL_TOOL,
    module: "d",
    label: "d.manual.tool",
    icon: ManualIcon,
    // after module m's two-rail satin (1), «Split and direct» (2) and «Direction lines» (3)
    // NOVAstitch (module 0, the human decision-maker rev 2155): Manual is the last of the five, after «Direction lines»
    after: "guides",
    order: 4,
    // its key (contract, «Tasti rapidi degli strumenti dei moduli», 03/12): in the tooltip and the shortcut list
    key: "N",
    onPointer,
    onKey,
    drawPreview: preview,
    onActivate: reset,
    onDeactivate: reset,
    lastPoint: () => points[points.length - 1] ?? null,
    hint: () => t("d.manual.hint"),
  });
}
