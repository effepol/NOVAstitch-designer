// Module p: «Indica» (key I, the human decision-maker 05/12), the user's finger on the hoop for the chat. A click
// marks a point, a drag marks an area and the line from where it was pressed to where it was let go (phase 3,
// Architetto 07/12: a cut or a direction for split_and_direct, one at a time); the mark stays (in any tool) until the next one, Esc with the tool
// picked, or a new design. The model reads it with read_design («fammi un quadrato lì»). It is not part of
// the design: no undo step, nothing saved.

import { createElement } from "react";
import { LocateFixed } from "lucide-react";
import { on } from "../core/events";
import { t } from "../core/i18n";
import { redrawCanvas, registerCanvasLayer, registerDrawingTool, type LayerInfo, type ToolPointerEvent } from "../core/registry";
import type { Vec2 } from "../../types";
import "./texts";

export const INDICA_TOOL = "p.indica";

export type Indicated = { point: Vec2 } | { area: { x: number; y: number; w: number; h: number }; line?: [Vec2, Vec2] } | null;

let indicated: Indicated = null;
let press: Vec2 | null = null;
let drag: Vec2 | null = null;
const listeners = new Set<() => void>();

export const getIndicated = (): Indicated => indicated;
export function onIndicatedChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Sets the mark (the tool, and the tests); null clears it. */
export function setIndicated(v: Indicated): void {
  indicated = v;
  for (const fn of [...listeners]) fn();
  redrawCanvas();
}

const round = (v: number) => Math.round(v * 10) / 10;
const pt = (p: Vec2): Vec2 => [round(p[0]), round(p[1])];

// a press that moves less than this (screen px) is a click
const CLICK_PX = 4;

function onPointer(e: ToolPointerEvent): void {
  if (e.button !== 0) return;
  if (e.kind === "down") {
    press = e.p;
    drag = null;
  } else if (e.kind === "move" && press) {
    drag = Math.hypot(e.p[0] - press[0], e.p[1] - press[1]) * e.scale >= CLICK_PX ? e.p : null;
    redrawCanvas();
  } else if (e.kind === "up" && press) {
    const a = press;
    const moved = Math.hypot(e.p[0] - a[0], e.p[1] - a[1]) * e.scale >= CLICK_PX;
    press = drag = null;
    if (!moved) setIndicated({ point: pt(a) });
    else {
      const [x0, y0] = pt([Math.min(a[0], e.p[0]), Math.min(a[1], e.p[1])]);
      const [x1, y1] = pt([Math.max(a[0], e.p[0]), Math.max(a[1], e.p[1])]);
      setIndicated({ area: { x: x0, y: y0, w: round(x1 - x0), h: round(y1 - y0) }, line: [pt(a), pt(e.p)] });
    }
  }
}

function onKey(key: "Enter" | "Escape" | "Backspace"): boolean {
  if (key !== "Escape" || (!indicated && !press)) return false;
  press = drag = null;
  setIndicated(null);
  return true;
}

const MARK = "#1a73e8";

function drawMark(ctx: CanvasRenderingContext2D, info: LayerInfo): void {
  const px = 1 / info.scale;
  ctx.save();
  ctx.strokeStyle = MARK;
  ctx.fillStyle = "rgba(26,115,232,.12)";
  ctx.lineWidth = 2 * px;
  const area = press && drag ? { x: Math.min(press[0], drag[0]), y: Math.min(press[1], drag[1]), w: Math.abs(drag[0] - press[0]), h: Math.abs(drag[1] - press[1]) } : indicated && "area" in indicated ? indicated.area : null;
  const line: [Vec2, Vec2] | null = press && drag ? [press, drag] : indicated && "area" in indicated ? (indicated.line ?? null) : null;
  if (area) {
    ctx.setLineDash([6 * px, 4 * px]);
    ctx.fillRect(area.x, area.y, area.w, area.h);
    ctx.strokeRect(area.x, area.y, area.w, area.h);
  }
  if (line) {
    // the line, pressed → let go: a dot where it starts, an arrow where it ends
    const [[x0, y0], [x1, y1]] = line;
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    const ang = Math.atan2(y1 - y0, x1 - x0);
    const k = 10 * px;
    ctx.moveTo(x1 - k * Math.cos(ang - 0.45), y1 - k * Math.sin(ang - 0.45));
    ctx.lineTo(x1, y1);
    ctx.lineTo(x1 - k * Math.cos(ang + 0.45), y1 - k * Math.sin(ang + 0.45));
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x0, y0, 3 * px, 0, Math.PI * 2);
    ctx.fillStyle = MARK;
    ctx.fill();
  } else if (indicated && "point" in indicated) {
    const [x, y] = indicated.point;
    const r = 7 * px;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.moveTo(x - 2 * r, y);
    ctx.lineTo(x - r / 2, y);
    ctx.moveTo(x + r / 2, y);
    ctx.lineTo(x + 2 * r, y);
    ctx.moveTo(x, y - 2 * r);
    ctx.lineTo(x, y - r / 2);
    ctx.moveTo(x, y + r / 2);
    ctx.lineTo(x, y + 2 * r);
    ctx.stroke();
  }
  ctx.restore();
}

const IndicaIcon = ({ size }: { size?: number }) => createElement(LocateFixed, { size });

/** The tool in the rail (key I) and its mark on the canvas; returns the function that removes them. */
export function installIndica(): () => void {
  const offs = [
    registerDrawingTool({
      id: INDICA_TOOL,
      module: "p",
      label: "p.indica.tool",
      icon: IndicaIcon,
      key: "I",
      crosshair: true,
      onPointer,
      onKey,
      drawPreview: (ctx, info) => press && drag && drawMark(ctx, info),
      onDeactivate: () => {
        press = drag = null;
      },
      hint: () => t("p.indica.hint"),
    }),
    registerCanvasLayer({ id: "p.indica.mark", module: "p", draw: (ctx, info) => !(press && drag) && drawMark(ctx, info) }),
    // another design (new or opened): the mark was on the one before
    on("doc.loaded", () => indicated && setIndicated(null)),
  ];
  return () => offs.forEach((off) => off());
}
