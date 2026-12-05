// Module m on the canvas: «Satin a due binari» and «Dividi e dirigi» as drawing
// tools of module 0's registry (they appear in Filum's tool rail). The tools
// only collect the clicks and draw the preview; the document changes through
// the commands m.satin.fromClicks and m.split.apply (one undo step each).
// Module c's cursor cross hooks onto them through lastPoint.

import { Columns2 } from "lucide-react";
import { SplitIcon } from "./icons";
import { activeThreadOf, useStore } from "../../store";
import type { DesignObject, PathNode, SplitGroup, SubPath, Vec2 } from "../../types";
import { groupOffers, groupPlan, splitGroupOf, splitGroupState } from "./group";
import { registerDrawingTool, type LayerInfo, type ToolPointerEvent } from "../core/registry";
import { runCommand } from "../core/commands";
import { currentMode } from "../core/mode";
import { t } from "../core/i18n";
import { draftStep, emptyDraft, previewOf, type TwoRailDraft } from "./twoRails";
import { lineStatus, placeEnd, planSplit, regionsOf, snapToOutline, splitWarnings, type Line, type SplitPlan } from "./split";
import "./texts";

/** Colours of the preview: rail 1 blue, rail 2 orange, rungs grey, cut lines brown, direction lines red, lines that do not count grey. */
export const COLORS = {
  rail1: "#1f6feb",
  rail2: "#f08c00",
  rung: "#8a8a8a",
  cut: "#8b4513",
  direction: "#d62828",
  invalid: "#a0a0a0",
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
// «Dividi e dirigi»

/** The lines drawn, in order: brown cuts and red directions, their ends on the shape's outline. */
let lines: { line: Line; kind: "cut" | "direction" }[] = [];
let pending: { line: Line; kind: "cut" | "direction" } | null = null;
/** An end of a drawn line being dragged (it slides along the outline). */
let dragging: { index: number; end: 0 | 1 } | null = null;
const of = (kind: "cut" | "direction") => lines.filter((l) => l.kind === kind).map((l) => l.line);

/** The lines drawn so far (for the tests and the panel). */
export const splitLines = (): { line: Line; kind: "cut" | "direction" }[] => lines.map((l) => ({ line: [l.line[0], l.line[1]], kind: l.kind }));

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
    movingEnd = null;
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
  editing = null;
  movingEnd = null;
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

function splitPointer(e: ToolPointerEvent): void {
  const o = targetObject();
  const g = editing ? currentGroup() : null;
  // the group's start and end: dragged anywhere in the shape; order, ways and links follow
  if (g && e.kind === "down") {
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
  if (g && e.kind === "down") {
    const grab = 8 / e.scale;
    const near = groupOffers(useStore.getState().doc, g).proposals.find((c) => {
      const t = alongCut(e.p, c);
      if (t !== null) return true;
      const ex: Vec2 = [c[1][0] - c[0][0], c[1][1] - c[0][1]];
      const l2 = ex[0] * ex[0] + ex[1] * ex[1];
      const u = Math.max(0, Math.min(1, ((e.p[0] - c[0][0]) * ex[0] + (e.p[1] - c[0][1]) * ex[1]) / (l2 || 1)));
      return Math.hypot(c[0][0] + ex[0] * u - e.p[0], c[0][1] + ex[1] * u - e.p[1]) <= grab;
    });
    if (near) {
      lines.push({ line: [near[0], near[1]], kind: "cut" });
      commitGroup();
      return;
    }
  }
  // a click on the cut offered for a piece that is no column takes it
  if (e.kind === "down" && o) {
    const grab = 8 / e.scale;
    const offer = (blockedPlan()?.blocked ?? []).map((x) => x.cut).find((c): c is Line => !!c && nearSegment(e.p, c, grab));
    if (offer) {
      lines.push({ line: [offer[0], offer[1]], kind: "cut" });
      if (editing) commitGroup();
      return;
    }
  }
  if (e.kind === "down") {
    if (!o) return toast("m.split.selectShape", "error");
    // pressing on an end of a line already drawn picks it up
    const grab = 8 / e.scale;
    for (let i = lines.length - 1; i >= 0 && !dragging; i--)
      for (const end of [0, 1] as const) if (Math.hypot(lines[i].line[end][0] - e.p[0], lines[i].line[end][1] - e.p[1]) <= grab) dragging = { index: i, end };
    if (dragging) return;
    // the right button draws a direction line, except in Assisted (there the direction is automatic)
    const kind = e.button === 2 ? "direction" : "cut";
    if (kind === "direction" && currentMode() === "assisted") return;
    const p = kind === "cut" ? snapToOutline(o, e.p) : snapEnd(o, e.p, -1);
    pending = { line: [p, p], kind };
    return;
  }
  if (!o) return;
  // ends stay on the outline or on a cut: the pointer's nearest point of them
  if (dragging) {
    const l = lines[dragging.index];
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
      dragging = null;
      if (editing) commitGroup();
    }
    return;
  }
  if (!pending) return;
  pending.line = [pending.line[0], snapEnd(o, e.p, -1)];
  if (e.kind !== "up") return;
  const [a, b] = pending.line;
  // a click without a drag adds no line
  const added = Math.hypot(b[0] - a[0], b[1] - a[1]) * e.scale >= 4;
  if (added) lines.push(pending);
  pending = null;
  if (added && editing) commitGroup();
}

function splitKey(key: "Enter" | "Escape" | "Backspace"): boolean {
  syncGroup();
  if (editing) {
    // a group: Backspace takes its last line away (made again at once); Enter has nothing to apply
    if (key !== "Backspace" || !lines.length) return false;
    lines = lines.slice(0, -1);
    commitGroup();
    return true;
  }
  if (key === "Escape") {
    if (!lines.length && !pending) return false;
    resetSplit();
    return true;
  }
  if (key === "Backspace") {
    if (!lines.length) return false;
    lines = lines.slice(0, -1);
    return true;
  }
  // Enter with nothing drawn changes nothing (a stray key does not convert the shape)
  if (!lines.length) return false;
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
  return true;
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
      if (b.cut) strokeLine(ctx, b.cut[0], b.cut[1], COLORS.invalid, 2.5 * px, [5 * px, 3 * px]);
    }
  ctx.setLineDash([]);
  for (const l of all) {
    const color = !ok(l) ? COLORS.invalid : l.kind === "cut" ? COLORS.cut : COLORS.direction;
    strokeLine(ctx, l.line[0], l.line[1], color, 2.5 * px, l === pending ? [4 * px, 3 * px] : []);
  }
  ctx.setLineDash([]);
  // a group's start (green circle) and end (purple square), to drag; the T's offered, grey and dashed
  const g = editing ? currentGroup() : null;
  if (g) {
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
  // the ends, to pick up and slide along the outline
  for (const l of lines)
    for (const p of l.line) {
      ctx.fillStyle = ok(l) ? (l.kind === "cut" ? COLORS.cut : COLORS.direction) : COLORS.invalid;
      ctx.beginPath();
      ctx.arc(p[0], p[1], 3.5 * px, 0, Math.PI * 2);
      ctx.fill();
    }
}

// ---------------------------------------------------------------------------

/** Registers both tools; returns the function that removes them. */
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
      drawPreview: splitPreview,
      onActivate: () => {
        resetSplit();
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
  ];
  return () => offs.forEach((off) => off());
}
