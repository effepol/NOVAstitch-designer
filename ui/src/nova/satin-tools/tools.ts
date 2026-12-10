// Module m on the canvas: «Satin a due binari», «Dividi e dirigi» and «Direzioni» as
// drawing tools of module 0's registry (they appear in Filum's tool rail; «Direzioni»
// takes the place of Filum's «Stitch direction», key D, decision of 05/12). The tools
// only collect the clicks and draw the preview; the document changes through
// the commands m.satin.fromClicks and m.split.apply (one undo step each).
// Module c's cursor cross hooks onto them through lastPoint.

import { Columns2 } from "lucide-react";
import { StitchAngle } from "../../icons/stitch";
import { SplitIcon } from "./icons";
import { activeThreadOf, useStore } from "../../store";
import type { DesignObject, PathNode, SplitGroup, SubPath, Vec2 } from "../../types";
import { flattenSubPath, constrainAngle } from "../../lib/bezier";
import { guideAcross, guideHit, guidesOf, isSatin, setGuides, type Guide } from "../../lib/satinGuides";
import { unitIds } from "../../canvas/transform";
import { groupOffers, groupPlan, splitGroupOf, splitGroupState } from "./group";
import { redrawCanvas, registerDrawingTool, type LayerInfo, type ToolKey, type ToolPointerEvent } from "../core/registry";
import { runCommand } from "../core/commands";
import { currentMode } from "../core/mode";
import { t } from "../core/i18n";
import { draftStep, emptyDraft, previewOf, type TwoRailDraft } from "./twoRails";
import { clipToEdges, edgeCrossings, guideOnEdges, lineInside, satinEdges, snapToEdges } from "./edges";
import { lineStatus, placeEnd, planSplit, regionsOf, snapToOutline, splitWarnings, type Line, type SplitPlan } from "./split";
import "./texts";

/**
 * Colours of the preview: rail 1 blue, rail 2 orange, rungs grey; cut lines bright green, direction
 * lines bright red, their ends yellow, the ends of the line selected white and larger (decision of
 * 05/12); lines that do not count grey. The cuts' green is lighter and yellower than the start's
 * (a dark green circle), and a cut is a line: the two are not mistaken.
 */
export const COLORS = {
  rail1: "#1f6feb",
  rail2: "#f08c00",
  rung: "#8a8a8a",
  cut: "#00e676",
  direction: "#ff1744",
  vertex: "#ffd600",
  selected: "#ffffff",
  invalid: "#a0a0a0",
  /** A grey direction line blinking after its warning: white in the bright half, seen on any thread. */
  greyBlink: "#ffffff",
  start: "#2b9348",
  end: "#6a4c93",
  edge: "#ffffff",
  /** A piece that is no column (rails rule, 02/12): nothing is sewn until it is cut. */
  blocked: "#e5383b",
} as const;

const toast = (key: string, kind: "info" | "error" = "info") => useStore.getState().toast(t(key), kind);

/** Run a command and select what it added. */
function runAndSelect(id: string, params: unknown): void {
  const before = new Set(useStore.getState().doc.objects.map((o) => o.id));
  runCommand(id, params);
  const added = useStore.getState().doc.objects.filter((o) => !before.has(o.id)).map((o) => o.id);
  if (added.length) useStore.getState().select(added);
}

function strokePath(ctx: CanvasRenderingContext2D, sp: SubPath): void {
  const n = sp.nodes;
  if (n.length < 2) return;
  ctx.beginPath();
  ctx.moveTo(n[0].p[0], n[0].p[1]);
  for (let k = 1; k < n.length; k++) {
    const a: PathNode = n[k - 1];
    const b: PathNode = n[k];
    if (a.o || b.i) {
      const c1 = a.o ?? a.p;
      const c2 = b.i ?? b.p;
      ctx.bezierCurveTo(c1[0], c1[1], c2[0], c2[1], b.p[0], b.p[1]);
    } else ctx.lineTo(b.p[0], b.p[1]);
  }
  ctx.stroke();
}

function strokeLine(ctx: CanvasRenderingContext2D, a: Vec2, b: Vec2, color: string, width: number, dash: number[] = []): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.setLineDash(dash);
  ctx.beginPath();
  ctx.moveTo(a[0], a[1]);
  ctx.lineTo(b[0], b[1]);
  ctx.stroke();
}

// ---------------------------------------------------------------------------
// «Satin a due binari» (Studio only)

let draft: TwoRailDraft = emptyDraft();
let hover: Vec2 | null = null;

function twoRailsPointer(e: ToolPointerEvent): void {
  if (e.kind === "move") {
    hover = e.p;
    return;
  }
  if (e.kind !== "down") return;
  draft = draftStep(draft, { type: "click", p: e.p, button: e.button === 2 ? "right" : "left" }).draft ?? emptyDraft();
}

function twoRailsKey(key: "Enter" | "Escape" | "Backspace"): boolean {
  if (key === "Backspace") {
    if (!draft.clicks.length) return false;
    draft = { clicks: draft.clicks.slice(0, -1) };
    return true;
  }
  if (key === "Escape") {
    if (!draft.clicks.length) return false;
    draft = emptyDraft();
    return true;
  }
  const r = draftStep(draft, { type: "enter" });
  draft = r.draft ?? emptyDraft();
  if (r.create) {
    const thread = activeThreadOf(useStore.getState()) ?? undefined;
    runAndSelect("m.satin.fromClicks", { ...r.create, ...(thread ? { thread } : {}) });
  }
  if (r.warning) toast(r.warning, r.create ? "info" : "error");
  return true;
}

function twoRailsPreview(ctx: CanvasRenderingContext2D, info: LayerInfo): void {
  const px = 1 / info.scale;
  const pv = previewOf(draft);
  const color = (c: "blue" | "orange") => (c === "blue" ? COLORS.rail1 : COLORS.rail2);
  for (const g of pv.rungs) strokeLine(ctx, g.a, g.b, COLORS.rung, 1.5 * px, [5 * px, 4 * px]);
  ctx.setLineDash([]);
  for (const r of pv.rails) {
    ctx.strokeStyle = color(r.color);
    ctx.lineWidth = 2 * px;
    strokePath(ctx, r.path);
  }
  // the next point's rail, from its previous point to the pointer
  const n = draft.clicks.length;
  if (hover && n >= 2) strokeLine(ctx, draft.clicks[n - 2].p, hover, n % 2 === 0 ? COLORS.rail1 : COLORS.rail2, 1 * px, [3 * px, 3 * px]);
  ctx.setLineDash([]);
  const half = 4 * px;
  for (const m of pv.points) {
    ctx.fillStyle = color(m.color);
    ctx.fillRect(m.p[0] - half, m.p[1] - half, 2 * half, 2 * half);
    ctx.strokeStyle = COLORS.edge;
    ctx.lineWidth = (m.curved ? 2 : 1) * px;
    ctx.strokeRect(m.p[0] - half, m.p[1] - half, 2 * half, 2 * half);
  }
}

// ---------------------------------------------------------------------------
// «Dividi e dirigi» (K) and, on a «Dividi e dirigi» group, «Direzioni» (D)

/** Which of the two tools is working the lines: «Dividi e dirigi» touches every line, «Direzioni» only the directions. */
let tool: "split" | "directions" = "split";
/** The lines drawn, in order: green cuts and red directions, their ends on the shape's outline. */
let lines: { line: Line; kind: "cut" | "direction" }[] = [];
let pending: { line: Line; kind: "cut" | "direction" } | null = null;
/** An end of a drawn line being dragged (it slides along the outline). */
let dragging: { index: number; end: 0 | 1 } | null = null;
/** The lines as they were when an end was picked up (a direction dragged out of the shape goes back). */
let dragFrom: { line: Line; kind: "cut" | "direction" }[] | null = null;
/** The line selected (a click on it): its ends white and larger; Canc/Del deletes it (decision of 05/12). */
let selected: number | null = null;
/** The line under the press, when the press started on it (a click without a drag selects it). */
let pressed: number | null = null;
const of = (kind: "cut" | "direction") => lines.filter((l) => l.kind === kind).map((l) => l.line);
/** Whether the tool at work may move or delete line i: «Direzioni» leaves the cuts as they are. */
const touchable = (i: number) => tool === "split" || lines[i]?.kind === "direction";

/** The lines drawn so far (for the tests and the panel). */
export const splitLines = (): { line: Line; kind: "cut" | "direction" }[] => lines.map((l) => ({ line: [l.line[0], l.line[1]], kind: l.kind }));
/** The line selected, its index in splitLines() (for the tests). */
export const selectedLine = (): number | null => selected;

/** The «Dividi e dirigi» group the selection is (its lines are on the canvas, each change makes it again). */
let editing: string | null = null;
/** Start or end of the group being dragged, and where it is. */
let movingEnd: { which: "start" | "end"; at: Vec2 } | null = null;

const currentGroup = (): SplitGroup | null => {
  const s = useStore.getState();
  return (s.selection.length && splitGroupOf(s.doc, s.selection[0])) || null;
};

/** The selection's group, its lines loaded when it is newly selected; a group changed by hand is unlinked first. */
function syncGroup(): SplitGroup | null {
  let g = currentGroup();
  if (g && g.id !== editing && splitGroupState(useStore.getState().doc, g).state !== "ok") {
    // a piece or a link deleted or reshaped by hand: the group becomes plain satins
    runCommand("m.split.unlink", { group: g.id });
    toast("m.split.unlinked");
    g = null;
  }
  if ((g?.id ?? null) !== editing) {
    editing = g?.id ?? null;
    lines = g ? [...g.cuts.map((l) => ({ line: l, kind: "cut" as const })), ...g.rungs.map((l) => ({ line: l, kind: "direction" as const }))] : [];
    pending = null;
    dragging = null;
    dragFrom = null;
    movingEnd = null;
    selected = null;
    pressed = null;
  }
  return g;
}

/** The shape the tool works on: the selected filled shape, or the shape a selected group was made from. */
function targetObject(): DesignObject | null {
  const g = syncGroup();
  if (g) return g.source;
  const s = useStore.getState();
  const o = s.doc.objects.find((x) => x.id === s.selection[0]);
  return o && !o.locked && !o.text && o.stitch.type !== "satin" && regionsOf(o).length ? o : null;
}
const target = () => targetObject()?.id ?? null;

const resetSplit = () => {
  lines = [];
  pending = null;
  dragging = null;
  dragFrom = null;
  editing = null;
  movingEnd = null;
  selected = null;
  pressed = null;
};

/** Where the group starts and ends: its own points, else the program's (cached: the preview asks at every frame). */
let endsCache: { doc: unknown; g: SplitGroup; ends: { start: Vec2; end: Vec2 } } | null = null;
function groupEnds(g: SplitGroup): { start: Vec2; end: Vec2 } {
  const doc = useStore.getState().doc;
  if (endsCache && endsCache.doc === doc && endsCache.g === g) return endsCache.ends;
  const objs = doc.objects.filter((o) => g.pieceIds.includes(o.id) || g.linkIds.includes(o.id));
  const first = objs[0]?.paths[0]?.nodes[0]?.p ?? [0, 0];
  const planned = g.start && g.end ? undefined : groupPlan(doc, g, { offers: false })?.ends;
  const ends = { start: g.start ?? planned?.start ?? first, end: g.end ?? planned?.end ?? first };
  endsCache = { doc, g, ends };
  return ends;
}

/** A change of the group's lines: its satins made again (one undo step). */
function commitGroup(): void {
  const g = currentGroup();
  if (!g) return;
  if (splitGroupState(useStore.getState().doc, g).state !== "ok") {
    runCommand("m.split.unlink", { group: g.id });
    toast("m.split.unlinked");
    resetSplit();
    return;
  }
  // a piece that is no column: the lines stay drawn, nothing is made until it is cut
  if (blockedPlan()?.blocked.length) {
    toast("m.split.blocked", "error");
    return;
  }
  runAndSelect("m.split.edit", { group: g.id, cuts: of("cut"), rungs: of("direction") });
  warnUncovered();
  warnGrey();
}

/** The plan of the lines drawn (cached: the preview asks at every frame). */
let planned: { key: string; doc: unknown; plan: SplitPlan | null } | null = null;
function blockedPlan(): SplitPlan | null {
  const doc = useStore.getState().doc;
  const g = editing ? currentGroup() : null;
  const o = targetObject();
  if (!o || !lines.length) return null;
  const params = { cuts: of("cut"), directions: currentMode() === "assisted" && !g ? [] : of("direction") };
  const key = JSON.stringify([g?.id ?? o.id, params]);
  if (planned && planned.key === key && planned.doc === doc) return planned.plan;
  // only the pieces: the preview shows the red ones; order, links and T's are worked out on Enter (decision of 05/12)
  const plan = g ? groupPlan(doc, g, { cuts: params.cuts, rungs: params.directions, piecesOnly: true }) : planSplit(doc, { id: o.id, ...params, piecesOnly: true });
  planned = { key, doc, plan };
  return plan;
}

/**
 * The direction lines that count for nothing (grey: not wholly inside one piece) are said, with
 * how many, and blink on the canvas for a while (Signor Poletti, rev 2028): a line is never
 * left out in silence. On «Applica» and on each change of a group.
 */
const BLINK_MS = 2400;
const BLINK_HALF = 300;
let blinkUntil = 0;
const realClock = () => (typeof performance !== "undefined" ? performance.now() : Date.now());
let clock = realClock;
/** The tests set the blink's clock (ms); none: the real one. */
export function setBlinkClock(c?: () => number): void {
  clock = c ?? realClock;
}
/** Whether the grey direction lines are in the bright half of their blink now (it starts bright). */
export function greyBlinkOn(at: number = clock()): boolean {
  const since = at - (blinkUntil - BLINK_MS);
  return since >= 0 && at < blinkUntil && Math.floor(since / BLINK_HALF) % 2 === 0;
}
function warnGrey(): void {
  const o = targetObject();
  if (!o) return;
  const n = lineStatus(o, { cuts: of("cut"), directions: of("direction") }).directions.filter((v) => !v).length;
  if (!n) return;
  useStore.getState().toast(t(n === 1 ? "m.split.greyDirection" : "m.split.greyDirections", { n }), "info");
  blinkUntil = clock() + BLINK_MS;
  const tick = () => {
    redrawCanvas();
    if (clock() < blinkUntil) (setTimeout(tick, BLINK_HALF) as { unref?: () => void }).unref?.();
  };
  tick();
}

/** After the group is made again: a link left uncovered is said (a grey T may solve it). */
function warnUncovered(): void {
  const g = currentGroup();
  if (g && groupOffers(useStore.getState().doc, g).uncovered) toast("m.split.uncovered");
}

/** Where a line's end goes, a cut's or a direction's: the nearest point of the outline, or of a cut (a T ends on its base; decision of 05/12 for directions). */
function snapEnd(o: DesignObject, p: Vec2, self: number): Vec2 {
  let best = snapToOutline(o, p);
  let bd = Math.hypot(best[0] - p[0], best[1] - p[1]);
  lines.forEach((l, i) => {
    if (i === self || l.kind !== "cut") return;
    const [a, b] = l.line;
    const e: Vec2 = [b[0] - a[0], b[1] - a[1]];
    const l2 = e[0] * e[0] + e[1] * e[1];
    if (l2 < 1e-18) return;
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * e[0] + (p[1] - a[1]) * e[1]) / l2));
    const q: Vec2 = [a[0] + e[0] * t, a[1] + e[1] * t];
    const d = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (d < bd) (bd = d), (best = q);
  });
  return best;
}

/** Where point q lies along segment c (0..1), when it lies on it (a T's end on its base); else null. */
function alongCut(q: Vec2, c: Line): number | null {
  const e: Vec2 = [c[1][0] - c[0][0], c[1][1] - c[0][1]];
  const l2 = e[0] * e[0] + e[1] * e[1];
  if (l2 < 1e-18) return null;
  const t = ((q[0] - c[0][0]) * e[0] + (q[1] - c[0][1]) * e[1]) / l2;
  const off = Math.hypot(c[0][0] + e[0] * t - q[0], c[0][1] + e[1] * t - q[1]);
  return t >= -1e-9 && t <= 1 + 1e-9 && off < 1e-6 ? t : null;
}

/** Whether q lies within `tol` of segment c. */
function nearSegment(q: Vec2, c: Line, tol: number): boolean {
  const ex: Vec2 = [c[1][0] - c[0][0], c[1][1] - c[0][1]];
  const l2 = ex[0] * ex[0] + ex[1] * ex[1];
  const u = Math.max(0, Math.min(1, ((q[0] - c[0][0]) * ex[0] + (q[1] - c[0][1]) * ex[1]) / (l2 || 1)));
  return Math.hypot(c[0][0] + ex[0] * u - q[0], c[0][1] + ex[1] * u - q[1]) <= tol;
}

/** Whether a direction line stays inside the shape (its ends on the outline or a cut; decision of 06/12). */
function directionInside(o: DesignObject, l: Line): boolean {
  const rings = regionsOf(o).flatMap((g) => [g.outer, ...g.holes].map((r) => r.map((n) => n.p)));
  return lineInside(rings, l, 0.05);
}

/** Take line i away: the selection follows the lines that stay. */
function removeLine(i: number): void {
  lines = lines.filter((_, k) => k !== i);
  if (selected === i) selected = null;
  else if (selected !== null && selected > i) selected--;
}

function splitPointer(e: ToolPointerEvent): void {
  const o = targetObject();
  const g = editing ? currentGroup() : null;
  const cutting = tool === "split";
  // the group's start and end: dragged anywhere in the shape; order, ways and links follow
  if (cutting && g && e.kind === "down") {
    const grab = 8 / e.scale;
    const ends = groupEnds(g);
    for (const which of ["start", "end"] as const) if (!movingEnd && Math.hypot(ends[which][0] - e.p[0], ends[which][1] - e.p[1]) <= grab) movingEnd = { which, at: e.p };
    if (movingEnd) return;
  }
  if (movingEnd) {
    // inside the shape or on its edge, counters included (as every object's pins)
    const at = g ? placeEnd(g.source, e.p) : e.p;
    movingEnd = { ...movingEnd, at };
    if (e.kind === "up" && g) {
      const ends = groupEnds(g);
      runAndSelect("m.split.setEnds", { group: g.id, start: movingEnd.which === "start" ? at : (g.start ?? ends.start), end: movingEnd.which === "end" ? at : (g.end ?? ends.end) });
      warnUncovered();
      movingEnd = null;
    }
    return;
  }
  // a click on a grey T offered for an uncovered link takes it: an ordinary cut
  if (cutting && g && e.kind === "down") {
    const grab = 8 / e.scale;
    const near = groupOffers(useStore.getState().doc, g).proposals.find((c) => alongCut(e.p, c) !== null || nearSegment(e.p, c, grab));
    if (near) {
      lines.push({ line: [near[0], near[1]], kind: "cut" });
      selected = null;
      commitGroup();
      return;
    }
  }
  // a click on the cut offered for a piece that is no column takes it
  if (cutting && e.kind === "down" && o) {
    const grab = 8 / e.scale;
    const offer = (blockedPlan()?.blocked ?? []).map((x) => x.cut).find((c): c is Line => !!c && nearSegment(e.p, c, grab));
    if (offer) {
      lines.push({ line: [offer[0], offer[1]], kind: "cut" });
      selected = null;
      if (editing) commitGroup();
      return;
    }
  }
  if (e.kind === "down") {
    if (!o) return toast("m.split.selectShape", "error");
    // pressing on an end of a line already drawn picks it up (and selects the line)
    const grab = 8 / e.scale;
    for (let i = lines.length - 1; i >= 0 && !dragging; i--)
      if (touchable(i)) for (const end of [0, 1] as const) if (Math.hypot(lines[i].line[end][0] - e.p[0], lines[i].line[end][1] - e.p[1]) <= grab) dragging = { index: i, end };
    if (dragging) {
      selected = dragging.index;
      return;
    }
    // pressing on a line: a click selects it, a drag draws a new line from there (a T from a cut)
    pressed = null;
    for (let i = lines.length - 1; i >= 0 && pressed === null; i--) if (touchable(i) && nearSegment(e.p, lines[i].line, grab)) pressed = i;
    // «Direzioni» draws directions only; «Dividi e dirigi» the right button draws a direction line,
    // except in Assisted (there the direction is automatic)
    const kind = !cutting || e.button === 2 ? "direction" : "cut";
    if (kind === "direction" && currentMode() === "assisted") {
      if (pressed !== null) selected = pressed;
      pressed = null;
      return;
    }
    const p = kind === "cut" ? snapToOutline(o, e.p) : snapEnd(o, e.p, -1);
    pending = { line: [p, p], kind };
    return;
  }
  if (!o) return;
  // ends stay on the outline or on a cut: the pointer's nearest point of them
  if (dragging) {
    const l = lines[dragging.index];
    if (!dragFrom) dragFrom = lines.map((x) => ({ ...x }));
    const line: Line = [l.line[0], l.line[1]];
    line[dragging.end] = snapEnd(o, e.p, dragging.index);
    // the T's and the directions ending on this cut slide along with it (decisions of 01/12 and 05/12)
    if (l.kind === "cut")
      lines.forEach((x, i) => {
        if (i === dragging!.index) return;
        const moved: Line = [x.line[0], x.line[1]];
        let changed = false;
        for (const end of [0, 1] as const) {
          const t = alongCut(x.line[end], l.line);
          if (t === null) continue;
          moved[end] = [line[0][0] + (line[1][0] - line[0][0]) * t, line[0][1] + (line[1][1] - line[0][1]) * t];
          changed = true;
        }
        if (changed) lines[i] = { ...x, line: moved };
      });
    lines[dragging.index] = { ...l, line };
    if (e.kind === "up") {
      // a direction dragged out of the shape goes back where it was
      if (l.kind === "direction" && !directionInside(o, line) && dragFrom) {
        lines = dragFrom;
        dragging = null;
        dragFrom = null;
        toast("m.directions.outside", "error");
        return;
      }
      dragging = null;
      dragFrom = null;
      if (editing) commitGroup();
    }
    return;
  }
  if (!pending) return;
  pending.line = [pending.line[0], snapEnd(o, e.p, -1)];
  if (e.kind !== "up") return;
  const [a, b] = pending.line;
  // a click without a drag adds no line: on a line it selects it, elsewhere it leaves the selection
  const drawn = Math.hypot(b[0] - a[0], b[1] - a[1]) * e.scale >= 4;
  // a direction line that leaves the shape in between is not made (decision of 06/12)
  const outside = drawn && pending.kind === "direction" && !directionInside(o, pending.line);
  if (outside) toast("m.directions.outside", "error");
  const added = drawn && !outside;
  if (added) lines.push(pending);
  selected = added ? null : pressed;
  pending = null;
  pressed = null;
  if (added && editing) commitGroup();
}

// Enter, Esc, Backspace and Canc/Del (deleteKey, module 0): Backspace takes the last line away, Canc/Del the line selected (decision of 05/12)

function splitKey(key: ToolKey): boolean {
  syncGroup();
  // Canc/Del: the line selected; with none, the key is not used (module 0 then gives it as Backspace)
  if (key === "Delete") {
    if (selected === null || !lines[selected] || !touchable(selected)) return false;
    removeLine(selected);
    if (editing) commitGroup();
    return true;
  }
  if (key === "Backspace") {
    // the last line the tool may take: «Direzioni» the last direction
    let last = lines.length - 1;
    while (last >= 0 && !touchable(last)) last--;
    if (last < 0) return false;
    removeLine(last);
    if (editing) commitGroup();
    return true;
  }
  if (editing) {
    // a group: Esc lets the selected line go; Enter has nothing to apply
    if (key === "Escape" && selected !== null) {
      selected = null;
      return true;
    }
    return false;
  }
  if (key === "Escape") {
    if (!lines.length && !pending) return false;
    resetSplit();
    return true;
  }
  // Enter with nothing drawn changes nothing (a stray key does not convert the shape)
  if (!lines.length || tool !== "split") return false;
  const id = target();
  if (!id) {
    toast("m.split.selectShape", "error");
    return true;
  }
  const params = { id, cuts: of("cut"), directions: currentMode() === "assisted" ? [] : of("direction") };
  const plan = planSplit(useStore.getState().doc, params);
  // a piece that is no column: Enter does nothing, the piece is red with the cut that would do
  if (plan?.blocked.length) {
    toast("m.split.blocked", "error");
    return true;
  }
  resetSplit();
  if (!plan) {
    toast("m.split.nothing", "error");
    return true;
  }
  runAndSelect("m.split.apply", params);
  for (const w of splitWarnings(plan, currentMode())) toast(w);
  warnGrey();
  return true;
}

/** A line's ends: yellow, the selected line's white and larger. */
function drawEnds(ctx: CanvasRenderingContext2D, ends: Vec2[], isSelected: boolean, px: number): void {
  ctx.fillStyle = isSelected ? COLORS.selected : COLORS.vertex;
  for (const p of ends) {
    ctx.beginPath();
    ctx.arc(p[0], p[1], (isSelected ? 5 : 3.5) * px, 0, Math.PI * 2);
    ctx.fill();
  }
}

function splitPreview(ctx: CanvasRenderingContext2D, info: LayerInfo): void {
  const px = 1 / info.scale;
  const o = targetObject();
  const all = [...lines, ...(pending ? [pending] : [])];
  // a cut that does not cross the shape, or a rung outside a piece, is grey: it counts for nothing
  const st = o ? lineStatus(o, { cuts: all.filter((l) => l.kind === "cut").map((l) => l.line), directions: all.filter((l) => l.kind === "direction").map((l) => l.line) }) : null;
  const ok = (l: (typeof all)[number]) => {
    if (!st) return true;
    const list = all.filter((x) => x.kind === l.kind);
    return (l.kind === "cut" ? st.cuts : st.directions)[list.indexOf(l)];
  };
  const cutting = tool === "split";
  // pieces that are no column: red, with the cut offered (grey, dashed; a click takes it)
  if (!pending && !dragging)
    for (const b of blockedPlan()?.blocked ?? []) {
      ctx.save();
      ctx.globalAlpha = 0.25;
      ctx.fillStyle = COLORS.blocked;
      ctx.beginPath();
      [...b.outline, b.outline[0]].forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])));
      ctx.fill();
      ctx.restore();
      if (b.cut && cutting) strokeLine(ctx, b.cut[0], b.cut[1], COLORS.invalid, 2.5 * px, [5 * px, 3 * px]);
    }
  ctx.setLineDash([]);
  for (const l of all) {
    const grey = !ok(l);
    const color = grey ? COLORS.invalid : l.kind === "cut" ? COLORS.cut : COLORS.direction;
    // a grey direction just said blinks: thicker and white in its bright half
    const blink = grey && l.kind === "direction" && greyBlinkOn();
    strokeLine(ctx, l.line[0], l.line[1], blink ? COLORS.greyBlink : color, (blink ? 4.5 : 2.5) * px, l === pending ? [4 * px, 3 * px] : []);
  }
  ctx.setLineDash([]);
  // a group's start (green circle) and end (purple square), to drag; the T's offered, grey and dashed
  const g = editing ? currentGroup() : null;
  if (g && cutting) {
    for (const c of groupOffers(useStore.getState().doc, g).proposals) strokeLine(ctx, c[0], c[1], COLORS.invalid, 2.5 * px, [5 * px, 3 * px]);
    ctx.setLineDash([]);
    const ends = groupEnds(g);
    const at = (w: "start" | "end") => (movingEnd?.which === w ? movingEnd.at : ends[w]);
    ctx.fillStyle = COLORS.start;
    ctx.beginPath();
    ctx.arc(at("start")[0], at("start")[1], 5 * px, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.end;
    ctx.fillRect(at("end")[0] - 4.5 * px, at("end")[1] - 4.5 * px, 9 * px, 9 * px);
  }
  // the ends of the lines the tool may move, to pick up and slide along the outline («Direzioni»: the cuts have none)
  lines.forEach((l, i) => {
    if (touchable(i)) drawEnds(ctx, l.line, i === selected, px);
  });
}

// ---------------------------------------------------------------------------
// «Direzioni» on a plain satin: the satin's guides, as Filum's «Stitch direction» made them
// (lib/satinGuides): a click across the column puts a guide there, a drag draws one (Shift: steps
// of 15°); its ends turn it, its middle moves it; Alt-click deletes it. Colours, selection and
// Canc/Del as «Dividi e dirigi». On any other object only Filum's message: the guides are for satins.

type GuideDrag =
  | { kind: "draw"; id: string; a: Vec2; b: Vec2; shift: boolean }
  | { kind: "end"; id: string; index: number; end: 0 | 1; moved: boolean; before: Guide[] }
  | { kind: "move"; id: string; index: number; start: Vec2; orig: Guide; moved: boolean; before: Guide[] };
let guideDrag: GuideDrag | null = null;
/** The guide selected: its satin and its index. */
let guideSel: { id: string; index: number } | null = null;

/** The guide selected (for the tests). */
export const selectedGuide = (): { id: string; index: number } | null => guideSel;

/** The plain satin selected (a piece of a «Dividi e dirigi» group is the group's, not this). */
function plainSatin(): DesignObject | null {
  const s = useStore.getState();
  return s.doc.objects.find((o) => s.selection.includes(o.id) && isSatin(o) && !splitGroupOf(s.doc, o.id)) ?? null;
}

const distToPolyline = (pts: Vec2[], p: Vec2): number => {
  if (pts.length === 1) return Math.hypot(p[0] - pts[0][0], p[1] - pts[0][1]);
  let best = Infinity;
  for (let i = 1; i < pts.length; i++) best = Math.min(best, segDist(p, pts[i - 1], pts[i]));
  return best;
};
function segDist(q: Vec2, a: Vec2, b: Vec2): number {
  const ex = b[0] - a[0];
  const ey = b[1] - a[1];
  const l2 = ex * ex + ey * ey;
  const u = l2 < 1e-18 ? 0 : Math.max(0, Math.min(1, ((q[0] - a[0]) * ex + (q[1] - a[1]) * ey) / l2));
  return Math.hypot(a[0] + ex * u - q[0], a[1] + ey * u - q[1]);
}
function insidePoly(poly: Vec2[], q: Vec2): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [a, b] = [poly[i], poly[j]];
    if (a[1] > q[1] !== b[1] > q[1] && q[0] < ((b[0] - a[0]) * (q[1] - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}

/** Whether a press at p is on object o: a satin's column (its rails, or its line and width), a shape's inside or its lines. */
function hitsObject(o: DesignObject, p: Vec2, tol: number): boolean {
  const flat = o.paths.filter((sp) => sp.nodes.length >= 2).map((sp) => flattenSubPath(sp, 0.2));
  if (!flat.length) return false;
  if (o.stitch.type === "satin") {
    if (flat.length === 1) return distToPolyline(flat[0], p) <= (o.stitch as { width: number }).width / 2 + tol;
    const [a, b] = flat;
    const d = (x: Vec2, y: Vec2) => Math.hypot(x[0] - y[0], x[1] - y[1]);
    const back = d(a[0], b[0]) + d(a[a.length - 1], b[b.length - 1]) > d(a[0], b[b.length - 1]) + d(a[a.length - 1], b[0]);
    return insidePoly([...a, ...(back ? b : [...b].reverse())], p) || flat.some((f) => distToPolyline(f, p) <= tol);
  }
  let inside = false;
  o.paths.forEach((sp, i) => {
    if (sp.closed && flat[i] && insidePoly(flat[i], p)) inside = !inside;
  });
  return inside || flat.some((f) => distToPolyline(f, p) <= tol);
}

/** The object under p, the topmost first (visible and not locked). */
function objectAt(p: Vec2, tol: number): DesignObject | null {
  const objs = useStore.getState().doc.objects;
  for (let i = objs.length - 1; i >= 0; i--) if (objs[i].visible && !objs[i].locked && hitsObject(objs[i], p, tol)) return objs[i];
  return null;
}

function guidesPointer(e: ToolPointerEvent): void {
  const s = useStore.getState();
  const grab = 8 / e.scale;
  if (e.kind === "down") {
    const sat = plainSatin();
    if (sat) {
      const hit = guideHit(guidesOf(sat), e.p, grab);
      if (hit) {
        // Alt-click deletes it (as in Filum)
        if (e.alt) {
          setGuides(sat.id, guidesOf(sat).filter((_, i) => i !== hit.index));
          guideSel = null;
          return;
        }
        guideSel = { id: sat.id, index: hit.index };
        s.checkpoint();
        const before = guidesOf(sat);
        guideDrag = hit.end === null ? { kind: "move", id: sat.id, index: hit.index, start: e.p, orig: before[hit.index], moved: false, before } : { kind: "end", id: sat.id, index: hit.index, end: hit.end, moved: false, before };
        return;
      }
    }
    // on a satin (the selected one, or another): a new guide; elsewhere it is selected, with Filum's message
    const h = objectAt(e.p, grab);
    const on = sat && (!h || h.id === sat.id || h.stitch.type !== "satin") ? sat : h && isSatin(h) ? h : null;
    guideSel = null;
    if (on && !splitGroupOf(s.doc, on.id)) {
      if (!s.selection.includes(on.id)) s.select([on.id]);
      guideDrag = { kind: "draw", id: on.id, a: e.p, b: e.p, shift: e.shift };
      return;
    }
    s.select(h ? unitIds(s.doc, h) : []);
    if (h && !splitGroupOf(s.doc, h.id)) toast("m.directions.forSatin");
    return;
  }
  const d = guideDrag;
  if (!d) return;
  const o = s.doc.objects.find((x) => x.id === d.id);
  const edges = o ? satinEdges(o) : null;
  if (d.kind === "draw") {
    d.b = e.shift ? constrainAngle(d.a, e.p, 15) : e.p;
    d.shift = e.shift;
    if (e.kind !== "up") return;
    guideDrag = null;
    if (!o) return;
    // a click: a guide across the column there, from edge to edge; a drag: the line drawn, its ends on the edges
    const g = Math.hypot(d.b[0] - d.a[0], d.b[1] - d.a[1]) * e.scale < 6 ? acrossOnEdges(o, d.a) : drawnGuide(o, d.a, d.b, d.shift);
    if (!g || !edges || !guideOnEdges(edges, g)) return toast("m.directions.outside", "error");
    setGuides(o.id, [...guidesOf(o), g]);
    guideSel = { id: o.id, index: guidesOf(o).length };
    return;
  }
  const guides = guidesOf(o);
  const cur = guides[d.index];
  if (cur && edges && e.kind === "move") {
    d.moved = true;
    let next: Guide;
    if (d.kind === "end") {
      // an end turns the guide round the other one (Shift: steps of 15°), and goes onto the edges
      // (a guide from an old file, its other end beyond the edge: that end goes onto the edge too)
      const fixed = snapToEdges(edges, cur[1 - d.end]).p;
      const p = e.shift ? shiftedEnd(edges, fixed, constrainAngle(fixed, e.p, 15)) : snapToEdges(edges, e.p).p;
      next = d.end === 0 ? [p, fixed] : [fixed, p];
    } else {
      // moved whole: along its own line, its two ends onto the edges
      const dv: Vec2 = [e.p[0] - d.start[0], e.p[1] - d.start[1]];
      const a: Vec2 = [d.orig[0][0] + dv[0], d.orig[0][1] + dv[1]];
      const b: Vec2 = [d.orig[1][0] + dv[0], d.orig[1][1] + dv[1]];
      next = clipToEdges(edges, a, b) ?? [a, b];
    }
    setGuides(d.id, guides.map((x, i) => (i === d.index ? next : x)), true);
  }
  if (e.kind === "up") {
    guideDrag = null;
    // a press that moved nothing leaves no undo step
    if (!d.moved) return s.dropCheckpoint();
    // a guide left with an end off the edges, or out of the column, goes back where it was
    const now = guidesOf(s.doc.objects.find((x) => x.id === d.id))[d.index];
    if (edges && now && !guideOnEdges(edges, now)) {
      setGuides(d.id, d.before, true);
      s.dropCheckpoint();
      toast("m.directions.outside", "error");
    }
  }
}

/** Filum's guide across the column at p (lib/satinGuides guideAcross), its ends on the edges instead of 0.6 mm beyond. */
function acrossOnEdges(o: DesignObject, p: Vec2): Guide | null {
  const g = guideAcross(o, p);
  const edges = satinEdges(o);
  return g && edges ? clipToEdges(edges, g[0], g[1]) : null;
}

/** A guide drawn from a to b: each end onto the nearest edge; with Shift the line keeps its angle (15° steps), its ends where it meets the edges. */
function drawnGuide(o: DesignObject, a: Vec2, b: Vec2, shift: boolean): Guide | null {
  const edges = satinEdges(o);
  if (!edges) return null;
  if (shift) return clipToEdges(edges, a, b);
  const p = snapToEdges(edges, a).p;
  const q = snapToEdges(edges, b).p;
  return Math.hypot(q[0] - p[0], q[1] - p[1]) < 1e-9 ? null : [p, q];
}

/** An end turned with Shift: where the line from the fixed end, at the angle given, meets an edge (the crossing nearest the pointer). */
function shiftedEnd(edges: [Vec2[], Vec2[]], fixed: Vec2, p: Vec2): Vec2 {
  const all = [...edgeCrossings(edges[0], fixed, p), ...edgeCrossings(edges[1], fixed, p)].filter((q) => Math.hypot(q[0] - fixed[0], q[1] - fixed[1]) > 1e-6);
  return all.reduce<Vec2 | null>((best, q) => (!best || Math.hypot(q[0] - p[0], q[1] - p[1]) < Math.hypot(best[0] - p[0], best[1] - p[1]) ? q : best), null) ?? snapToEdges(edges, p).p;
}

function guidesKey(key: ToolKey): boolean {
  const sat = plainSatin();
  const guides = guidesOf(sat ?? undefined);
  if (guideSel && (!sat || guideSel.id !== sat.id || guideSel.index >= guides.length)) guideSel = null;
  if (!sat) return false;
  if (key === "Delete") {
    if (!guideSel) return false;
    setGuides(sat.id, guides.filter((_, i) => i !== guideSel!.index));
    guideSel = null;
    return true;
  }
  if (key === "Backspace") {
    if (!guides.length) return false;
    setGuides(sat.id, guides.slice(0, -1));
    if (guideSel?.index === guides.length - 1) guideSel = null;
    return true;
  }
  if (key === "Escape" && guideSel) {
    guideSel = null;
    return true;
  }
  return false;
}

function guidesPreview(ctx: CanvasRenderingContext2D, info: LayerInfo): void {
  const px = 1 / info.scale;
  const sat = plainSatin();
  const guides = guidesOf(sat ?? undefined);
  for (const g of guides) strokeLine(ctx, g[0], g[1], COLORS.direction, 2.5 * px);
  if (guideDrag?.kind === "draw") {
    const o = useStore.getState().doc.objects.find((x) => x.id === guideDrag!.id);
    const g = (o && drawnGuide(o, guideDrag.a, guideDrag.b, guideDrag.shift)) ?? [guideDrag.a, guideDrag.b];
    strokeLine(ctx, g[0], g[1], COLORS.direction, 2.5 * px, [4 * px, 3 * px]);
  }
  ctx.setLineDash([]);
  guides.forEach((g, i) => drawEnds(ctx, g, !!sat && guideSel?.id === sat.id && guideSel.index === i, px));
}

/** «Direzioni»: on a «Dividi e dirigi» group its direction lines, elsewhere a satin's guides. */
const onGroup = () => !!syncGroup();
const directionsPointer = (e: ToolPointerEvent) => (onGroup() ? splitPointer(e) : guidesPointer(e));
const directionsKey = (key: ToolKey) => (onGroup() ? splitKey(key) : guidesKey(key));
const directionsPreview = (ctx: CanvasRenderingContext2D, info: LayerInfo) => (onGroup() ? splitPreview(ctx, info) : guidesPreview(ctx, info));
const resetGuides = () => {
  guideDrag = null;
  guideSel = null;
};

// ---------------------------------------------------------------------------

/** Registers the three tools; returns the function that removes them. */
export function registerSatinTools(): () => void {
  const offs = [
    registerDrawingTool({
      id: "m.twoRails",
      module: "m",
      label: "m.tool.twoRails",
      icon: Columns2,
      order: 1,
      key: "W",
      onPointer: twoRailsPointer,
      onKey: twoRailsKey,
      drawPreview: twoRailsPreview,
      onActivate: () => {
        draft = emptyDraft();
        hover = null;
        // the two-rail satin belongs to Studio
        if (currentMode() === "assisted") {
          toast("m.twoRails.studioOnly");
          useStore.getState().setTool("select");
        }
      },
      onDeactivate: () => {
        draft = emptyDraft();
        hover = null;
      },
      lastPoint: () => draft.clicks[draft.clicks.length - 1]?.p ?? null,
      after: "guides",
      // the canvas label of the moment: which rail the next click is on, and what Enter does
      hint: () => {
        const n = draft.clicks.length;
        if (!n) return t("m.hint.twoRails.start");
        const rail = n % 2 === 0 ? 1 : 2;
        return t(Math.floor(n / 2) >= 2 ? "m.hint.twoRails.ready" : "m.hint.twoRails.next", { rail });
      },
    }),
    registerDrawingTool({
      id: "m.split",
      module: "m",
      label: "m.tool.split",
      icon: SplitIcon,
      order: 2,
      key: "K",
      onPointer: splitPointer,
      onKey: splitKey,
      deleteKey: true,
      drawPreview: splitPreview,
      onActivate: () => {
        resetSplit();
        tool = "split";
        syncGroup();
      },
      onDeactivate: resetSplit,
      lastPoint: () => (dragging ? (lines[dragging.index]?.line[1 - dragging.end] ?? null) : (pending?.line[0] ?? null)),
      after: "guides",
      // the canvas label of the moment: a group, a shape (no direction lines in Assisted), or nothing selected
      hint: () => {
        if (currentGroup()) return t("m.hint.split.group");
        if (!targetObject()) return t("m.hint.split.select");
        return t(currentMode() === "assisted" ? "m.hint.split.assisted" : "m.hint.split.shape");
      },
    }),
    registerDrawingTool({
      id: "m.directions",
      module: "m",
      label: "m.tool.directions",
      icon: StitchAngle,
      order: 3,
      key: "D",
      replaces: "guides",
      // in the rail after «Dividi e dirigi» (decision of 06/12; module 0's #262)
      after: "guides",
      onPointer: directionsPointer,
      onKey: directionsKey,
      deleteKey: true,
      drawPreview: directionsPreview,
      onActivate: () => {
        resetSplit();
        resetGuides();
        tool = "directions";
        syncGroup();
      },
      onDeactivate: () => {
        resetSplit();
        resetGuides();
        tool = "split";
      },
      lastPoint: () => (guideDrag?.kind === "draw" ? guideDrag.a : dragging ? (lines[dragging.index]?.line[1 - dragging.end] ?? null) : (pending?.line[0] ?? null)),
      hint: () => t(currentGroup() ? "m.hint.directions.group" : plainSatin() ? "m.hint.directions.satin" : "m.hint.directions.select"),
    }),
  ];
  return () => offs.forEach((off) => off());
}
