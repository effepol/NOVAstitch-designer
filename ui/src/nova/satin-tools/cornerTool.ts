// Module m — «Angoli», the tool (rev 2266–2267, the human decider's simple version). With a satin (or a «Dividi e
// dirigi» group made from it) selected, a marker on each sharp corner: the colour and letter of its style. A click
// turns the style (Normale → Mitrale → A cappuccio → Sovrapposto → Normale), the corner made again at once, one
// undo step; a style the corner cannot have (a piece would be no column) is skipped and the line at the bottom says
// why. «Modificabile» is out of the turn: the right click (again: back to Normale). It takes the place of the dot
// that «Direzioni» had (rev 2205).

import { useStore } from "../../store";
import type { StitchDocument, Vec2 } from "../../types";
import { isSatin } from "../../lib/satinGuides";
import { markToolPicked, HINT_MS } from "../core/canvasHint";
import { registerDrawingTool, type LayerInfo, type ToolPointerEvent } from "../core/registry";
import { runFromPanel } from "../core/commands";
import { t } from "../core/i18n";
import { applyCorners, cornerCount, cornerTypes, type CornerKind, type CornerStyle } from "./corners";
import { splitGroupOf } from "./group";
import { CornerIcon } from "./icons";
import "./texts";

export const CORNER_TOOL = "m.corners";
/** The turn of the styles, a click each. */
export const CORNER_CYCLE: CornerStyle[] = ["normal", "mitred", "capped", "overlap"];

/** The markers (the PNG approved, rev 2267): colour and letter of each style; «none»: a corner with no type, its stitches
 *  following lines away from it (a satin with no line at all is Normale, rev 2270). */
export const MARK: Record<CornerKind | "none", { color: string; letter: string }> = {
  normal: { color: "#787e88", letter: "N" },
  mitred: { color: "#1f6feb", letter: "M" },
  capped: { color: "#0c8599", letter: "C" },
  overlap: { color: "#e8590c", letter: "S" },
  free: { color: "#9c36b5", letter: "✎" },
  none: { color: "#ffffff", letter: "" },
};

/** The satin whose corners the tool shows, by its field holder's id (the satin, or the group's source): kept when
 *  the selection empties (an undo of a corner that made the group), so the markers stay on it. */
let owner: string | null = null;

/** The satin, or the first piece of the group, the tool works on; null: none. */
export function cornerTarget(doc: StitchDocument, selection: readonly string[]): string | null {
  const id = selection[0];
  if (id) {
    const g = splitGroupOf(doc, id);
    if (g) {
      owner = g.source.id;
      return g.pieceIds[0] ?? null;
    }
    const o = doc.objects.find((x) => x.id === id);
    if (o && isSatin(o)) {
      owner = o.id;
      return o.id;
    }
    return null;
  }
  if (!owner) return null;
  const g = (doc.nova?.splitGroups ?? []).find((x) => x.source.id === owner);
  if (g) return g.pieceIds[0] ?? null;
  const o = doc.objects.find((x) => x.id === owner);
  return o && isSatin(o) ? o.id : null;
}

/** The markers: halfway from each sharp corner's inner vertex to its outer one, with the corner's type. */
export function cornerMarks(doc: StitchDocument, selection: readonly string[]): { index: number; at: Vec2; kind: CornerKind | null }[] {
  const id = cornerTarget(doc, selection);
  if (!id) return [];
  return cornerTypes(doc, id).map((c) => ({ index: c.index, at: [(c.c.inner[0] + c.c.outer[0]) / 2, (c.c.inner[1] + c.c.outer[1]) / 2] as Vec2, kind: c.kind }));
}

/**
 * A style put on satin `id`: on corner `corner`, or (null) on every corner not "free"; the group made stays
 * selected, as «Dividi e dirigi» (04/12). One undo step.
 */
export function applyStyle(id: string, style: CornerStyle, corner: number | null): void {
  const doc = useStore.getState().doc;
  if (!cornerCount(doc, id)) {
    useStore.getState().toast(t("m.corners.none"));
    return;
  }
  const g = splitGroupOf(doc, id);
  runFromPanel("m.corners.apply", corner === null ? { id, style } : { id, style, corner });
  const now = useStore.getState().doc;
  const made = (now.nova?.splitGroups ?? []).find((x) => (g ? x.id === g.id : x.source.id === id && x.pieceIds.every((p) => !doc.objects.some((o) => o.id === p))));
  if (made && now !== doc) useStore.getState().select([...made.pieceIds, ...made.linkIds]);
}

/** The style a click gives corner `corner` of satin `id`: the next of the turn the corner can have, and those
 *  skipped on the way (a piece would be no column); null: none other. */
export function nextStyle(doc: StitchDocument, id: string, corner: number): { style: CornerStyle | null; skipped: CornerStyle[] } {
  const now = cornerTypes(doc, id)[corner]?.kind ?? null;
  const from = now && now !== "free" ? CORNER_CYCLE.indexOf(now) : -1;
  const skipped: CornerStyle[] = [];
  for (let k = 1; k <= CORNER_CYCLE.length; k++) {
    const style = CORNER_CYCLE[(from + k) % CORNER_CYCLE.length];
    if (style === now) break;
    if (applyCorners(doc, { id, style, corner }) !== doc) return { style, skipped };
    skipped.push(style);
  }
  return { style: null, skipped };
}

/** The line at the bottom after a click that has something to say, and when it was said. */
let note: { text: string; at: number } | null = null;
function say(text: string | null): void {
  note = text ? { text, at: Date.now() } : null;
  // the canvas label shows again for its 10 s, with the note
  if (text) markToolPicked();
}
const styleName = (s: CornerStyle) => t(`m.corners.${s}`);

/** A click on a marker (left: the next style; right: editable, or back to Normale). */
function cornerPointer(e: ToolPointerEvent): void {
  if (e.kind !== "down") return;
  const doc = useStore.getState().doc;
  const id = cornerTarget(doc, useStore.getState().selection);
  if (!id) return;
  const hit = cornerMarks(doc, useStore.getState().selection).find((m) => Math.hypot(m.at[0] - e.p[0], m.at[1] - e.p[1]) <= 10 / e.scale);
  if (!hit) return;
  if (e.button === 2) {
    say(null);
    if (hit.kind === "free") applyStyle(id, "normal", hit.index);
    else runFromPanel("m.corners.free", { id, corner: hit.index });
    return;
  }
  if (hit.kind === "free") {
    say(t("m.corners.freeClick"));
    return;
  }
  const { style, skipped } = nextStyle(doc, id, hit.index);
  const why = skipped.length ? t(skipped.length === 1 ? "m.corners.skip.one" : "m.corners.skip.many", { styles: skipped.map(styleName).join(t("m.corners.and")) }) : null;
  if (!style) {
    say(t("m.corners.stuck"));
    return;
  }
  applyStyle(id, style, hit.index);
  say(why);
}

/** The markers: a disc of the style's colour with its letter; editable: a ring with the pen; no type: white. */
function cornerPreview(ctx: CanvasRenderingContext2D, info: LayerInfo): void {
  const s = useStore.getState();
  const px = 1 / info.scale;
  ctx.setLineDash([]);
  for (const m of cornerMarks(s.doc, s.selection)) {
    const mark = MARK[m.kind ?? "none"];
    const r = 9 * px;
    ctx.beginPath();
    ctx.arc(m.at[0], m.at[1], r, 0, Math.PI * 2);
    if (m.kind === "free") {
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.strokeStyle = mark.color;
      ctx.lineWidth = 2.5 * px;
    } else {
      ctx.fillStyle = mark.color;
      ctx.fill();
      ctx.strokeStyle = m.kind ? "#ffffff" : "#5a5a62";
      ctx.lineWidth = 1.5 * px;
    }
    ctx.stroke();
    if (mark.letter) {
      ctx.save();
      ctx.translate(m.at[0], m.at[1]);
      ctx.scale(px, px);
      ctx.fillStyle = m.kind === "free" ? mark.color : "#ffffff";
      ctx.font = "bold 11px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(mark.letter, 0, 0.5);
      ctx.restore();
    }
  }
}

/** The canvas label: the note of the last click for its 10 s, else what to do. */
function cornerHint(): string {
  if (note && Date.now() - note.at < HINT_MS) return note.text;
  const s = useStore.getState();
  const id = cornerTarget(s.doc, s.selection);
  if (!id) return t("m.hint.corners.select");
  return t(cornerCount(s.doc, id) ? "m.hint.corners.satin" : "m.hint.corners.none");
}

/** Registers «Angoli»; returns the function that removes it. */
export function registerCornerTool(): () => void {
  return registerDrawingTool({
    id: CORNER_TOOL,
    module: "m",
    label: "m.tool.corners",
    name: "m.tool.name.corners",
    icon: CornerIcon,
    // after «Direzioni» (3), before module d's Manual (4): Manual stays last (rev 2155)
    order: 3.5,
    key: "L",
    // in the rail after «Direzioni» (in Filum's group after Stitch direction)
    after: "guides",
    cursor: "pointer",
    crosshair: false,
    onPointer: cornerPointer,
    drawPreview: cornerPreview,
    onActivate: () => say(null),
    onDeactivate: () => say(null),
    hint: cornerHint,
  });
}
