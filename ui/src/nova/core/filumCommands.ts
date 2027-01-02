// Filum's actions as named commands (module 0 for module p, the human decision-maker, 05/12): what the assistant's
// bridge asks of the open design. Each one is one undo step (runCommand → store.commit once) and does
// the same change as the panel or the tool it stands for, through the same functions:
//   0.shape.add          the shape tool and the pen (canvas/Canvas.tsx)
//   0.transform          the Transform panel (components/TransformPanel.tsx) and its mirror buttons
//   0.stitch.style       the stitch style cards (components/StitchPanel.tsx)
//   0.stitch.set         the stitch panel's values (store.updateStitch), within stitchLimits.ts
//   0.objects.delete     Delete (store.deleteSelection)
//   0.objects.duplicate  Duplicate (store.duplicateSelection)
//   0.object.setThread   the thread of objects (store.updateObject, ensureThread)
//   0.doc.new            File ▸ New (lib/actions.ts newDesign), as one undo step: see newDesignByCommand
// Everything a command changes happens inside its apply (a new thread too). The selection is not part of
// the design: the bridge sets it after runCommand. A request that cannot be done throws a CommandError
// (code, field when there is one, the reason in the current language) and the design is not changed.

import { newDesign } from "../../lib/actions";
import { mirrorObjects } from "../../lib/arrange";
import { defaultRunning, defaultStitch, objectBounds, rotateAbout, scaleAbout, translateMat, uid, unionBoxes, type Box } from "../../lib/geometry";
import { skewAbout } from "../../canvas/transform";
import { allStitchStyles, hasClosedPath, isFillStyle, withStyle } from "../../components/StitchPanel";
import { transformObjects } from "../../components/TransformPanel";
import { duplicatesOf, withObjectsAdded, withObjectsDeleted, withStitchPatch, withThreadOfColor, type StitchPatch } from "../../store";
import type { DesignObject, StitchDocument, StitchParams, SubPath, Vec2 } from "../../types";
import { CommandError, registerCommand, type Command } from "./commands";
import { blankObject, shapeToolObject } from "./filumObjects";
import { t } from "./i18n";
import { checkStitchPatch } from "./stitchLimits";

const fail = (code: string, key: string, vars: Record<string, string | number> = {}, field?: string): never => {
  throw new CommandError(code, t(key, vars), field);
};

/** The objects named, in the design's order; an empty list or a missing id is refused. */
function objectsOf(d: StitchDocument, ids: unknown): DesignObject[] {
  if (!Array.isArray(ids) || !ids.length) fail("no_objects", "core.cmd.no_objects", {}, "ids");
  const list = ids as unknown[];
  for (const id of list) if (typeof id !== "string" || !d.objects.some((o) => o.id === id)) fail("not_found", "core.cmd.not_found", { id: String(id) }, "ids");
  return d.objects.filter((o) => list.includes(o.id));
}

/** Objects that can be changed: locked ones are left as the panel leaves them; all locked is refused. */
function unlockedOf(d: StitchDocument, ids: unknown): DesignObject[] {
  const objs = objectsOf(d, ids);
  const free = objs.filter((o) => !o.locked);
  if (!free.length) fail("locked", "core.cmd.locked", { name: objs[0].name }, "ids");
  return free;
}

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isPoint = (v: unknown): v is Vec2 => Array.isArray(v) && v.length === 2 && isNum(v[0]) && isNum(v[1]);

// ---------------------------------------------------------------------------
// 0.shape.add

export interface ShapeAddParams {
  /** The new object's id (the bridge chooses it, so it knows the object). */
  id: string;
  kind: "rect" | "ellipse" | "polygon" | "star" | "path";
  /** rect, ellipse, polygon, star: the box, mm (x, y: its top-left corner on the hoop). */
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  /** rect: rounded corners, mm (the shape tool's radius). */
  radius?: number;
  /** polygon, star: sides or points (the shape tool's, 3–24). */
  sides?: number;
  /** star: the inner points' distance, 0–1 (the shape tool's). */
  inner?: number;
  /** path: its points, mm; closed or open. */
  nodes?: Vec2[];
  closed?: boolean;
  /** The stitch (its defaults): fill for a closed shape, running stitch for an open path unless given. */
  stitch?: "fill" | "satin" | "running" | "triple";
  /** A thread of the design; else the first one, or a new «Cherry» when there is none (as the tools do). */
  thread?: string;
  /** The name's base («Rettangolo» → «Rettangolo 1»); else the tool's. */
  name?: string;
}

const SHAPE_TOOL_DEFAULTS = { radius: 0, sides: 6, inner: 0.5 };

function addShape(d: StitchDocument, p: ShapeAddParams): StitchDocument {
  if (typeof p?.id !== "string" || !p.id) fail("bad_params", "core.cmd.bad_params", { field: "id" }, "id");
  if (d.objects.some((o) => o.id === p.id)) fail("id_taken", "core.cmd.id_taken", { id: p.id }, "id");
  let path: SubPath;
  let base: string;
  if (p.kind === "path") {
    const nodes = p.nodes;
    if (!Array.isArray(nodes) || nodes.length < 2 || !nodes.every(isPoint)) fail("bad_shape", "core.cmd.path_points", {}, "nodes");
    const closed = !!p.closed && nodes!.length >= 3;
    path = { closed, nodes: nodes!.map((q) => ({ p: [q[0], q[1]] as Vec2 })) };
    base = "";
  } else if (p.kind === "rect" || p.kind === "ellipse" || p.kind === "polygon" || p.kind === "star") {
    for (const k of ["x", "y", "w", "h"] as const) if (!isNum(p[k])) fail("bad_params", "core.cmd.bad_params", { field: k }, k);
    // the shape tool makes nothing smaller than half a millimetre
    if (!(p.w! > 0.5 && p.h! > 0.5)) fail("bad_shape", "core.cmd.too_small", {}, p.w! > 0.5 ? "h" : "w");
    const so = {
      kind: p.kind === "ellipse" || p.kind === "rect" ? ("rect" as const) : p.kind,
      radius: p.kind === "rect" ? (p.radius ?? SHAPE_TOOL_DEFAULTS.radius) : 0,
      sides: Math.round(p.sides ?? SHAPE_TOOL_DEFAULTS.sides),
      inner: p.inner ?? SHAPE_TOOL_DEFAULTS.inner,
    };
    if (!isNum(so.radius) || so.radius < 0) fail("bad_params", "core.cmd.bad_params", { field: "radius" }, "radius");
    if (!(so.sides >= 3 && so.sides <= 24)) fail("bad_params", "core.cmd.bad_params", { field: "sides" }, "sides");
    if (!(isNum(so.inner) && so.inner > 0 && so.inner < 1)) fail("bad_params", "core.cmd.bad_params", { field: "inner" }, "inner");
    const r = shapeToolObject(p.kind === "ellipse" ? "ellipse" : "rect", { x: p.x!, y: p.y!, w: p.w!, h: p.h! }, so);
    path = r.path;
    base = r.name;
  } else return fail("bad_params", "core.cmd.bad_params", { field: "kind" }, "kind");
  const kind = p.stitch ?? (path.closed ? "fill" : "running");
  if (!["fill", "satin", "running", "triple"].includes(kind)) fail("bad_params", "core.cmd.bad_params", { field: "stitch" }, "stitch");
  if (kind === "fill" && !path.closed) fail("bad_shape", "core.cmd.fill_needs_closed", {}, "stitch");
  // the pen's own stitches: running (its defaults) or triple (two extra passes)
  const stitch: StitchParams = kind === "triple" ? ({ type: "running", ...defaultRunning(), beanRepeats: 2 } as StitchParams) : defaultStitch(kind as StitchParams["type"]);
  if (!base) base = t(stitch.type === "fill" ? "core.names.fill" : stitch.type === "satin" ? "core.names.satin" : "core.names.running");
  let doc = d;
  let thread = p.thread;
  if (thread !== undefined) {
    if (!d.threads.some((x) => x.id === thread)) fail("not_found", "core.cmd.thread_not_found", { id: String(thread) }, "thread");
  } else {
    thread = d.threads[0]?.id;
    if (!thread) {
      // a design without threads: the tools' first thread, in the same undo step
      const r = withThreadOfColor(d, "#b3203a", "Cherry");
      doc = r.doc;
      thread = r.id;
    }
  }
  const o = blankObject(doc, [path], stitch, p.name?.trim() || base, thread!, p.id);
  return withObjectsAdded(doc, [o]);
}

// ---------------------------------------------------------------------------
// 0.transform

export interface TransformParams {
  ids: string[];
  /** Exactly one of: */
  move?: Vec2;
  /** Factors: [0.8, 0.8] makes them 20 % smaller. */
  scale?: Vec2;
  /** Degrees, clockwise on the hoop as the panel's. */
  rotate?: number;
  mirror?: "h" | "v";
  /** Degrees, as the panel's skew fields (less than 80). */
  skew?: Vec2;
  /** The point scale, rotation and skew are about, mm; else the middle of the objects' box (the panel's default). */
  about?: Vec2;
}

function transform(d: StitchDocument, p: TransformParams): StitchDocument {
  const objs = objectsOf(d, p?.ids);
  unlockedOf(d, p.ids);
  const ops = (["move", "scale", "rotate", "mirror", "skew"] as const).filter((k) => p[k] !== undefined);
  if (ops.length !== 1) fail("bad_params", "core.cmd.one_transform", {}, ops[1] ?? "move");
  if (p.mirror !== undefined) {
    if (p.mirror !== "h" && p.mirror !== "v") fail("bad_params", "core.cmd.bad_params", { field: "mirror" }, "mirror");
    return mirrorObjects(d, p.ids, p.mirror);
  }
  const b: Box | null = unionBoxes(objs.map(objectBounds));
  if (!b) return d;
  if (p.about !== undefined && !isPoint(p.about)) fail("bad_params", "core.cmd.bad_params", { field: "about" }, "about");
  const [cx, cy] = p.about ?? [b.x + b.w / 2, b.y + b.h / 2];
  const ids = p.ids;
  if (p.move !== undefined) {
    if (!isPoint(p.move)) fail("bad_params", "core.cmd.bad_params", { field: "move" }, "move");
    return transformObjects(d, ids, translateMat(p.move[0], p.move[1]));
  }
  if (p.scale !== undefined) {
    if (!isPoint(p.scale) || !(p.scale[0] > 0 && p.scale[1] > 0)) fail("bad_params", "core.cmd.scale_positive", {}, "scale");
    return transformObjects(d, ids, scaleAbout(p.scale[0], p.scale[1], cx, cy));
  }
  if (p.rotate !== undefined) {
    if (!isNum(p.rotate)) fail("bad_params", "core.cmd.bad_params", { field: "rotate" }, "rotate");
    return transformObjects(d, ids, rotateAbout(p.rotate, cx, cy), p.rotate);
  }
  if (!isPoint(p.skew) || Math.abs(p.skew[0]) >= 80 || Math.abs(p.skew[1]) >= 80) fail("bad_params", "core.cmd.skew_range", {}, "skew");
  const [sx, sy] = p.skew!;
  return transformObjects(d, ids, skewAbout(Math.tan((sx * Math.PI) / 180), Math.tan((sy * Math.PI) / 180), cx, cy));
}

// ---------------------------------------------------------------------------
// 0.stitch.style, 0.stitch.set

export interface StitchStyleParams {
  ids: string[];
  /** A style card's id: tatami, satin, run, triple, … or a module's registered stitch type. */
  style: string;
}

function stitchStyle(d: StitchDocument, p: StitchStyleParams): StitchDocument {
  const objs = unlockedOf(d, p?.ids);
  const s = allStitchStyles().find((x) => x.id === p.style);
  if (!s) return fail("unknown_style", "core.cmd.unknown_style", { style: String(p.style) }, "style");
  for (const o of objs) {
    // shading, gradients and tartans are made on one shape at a time, in the panel
    if (typeof s.apply(o) === "string") fail("not_supported", "core.cmd.style_panel_only", { style: s.label }, "style");
    if (o.stitch.type === "fill" && (o.stitch.gradient || o.stitch.tartan)) fail("not_supported", "core.cmd.layered", { name: o.name }, "ids");
    if (isFillStyle(s) && !hasClosedPath(o)) fail("not_applicable", "core.cmd.fill_needs_closed_named", { style: s.label, name: o.name }, "style");
    const why = s.needs?.(o);
    if (why) fail("not_applicable", "core.cmd.style_not_here", { style: s.label, name: o.name, why }, "style");
  }
  return withStyle(d, new Set(objs.map((o) => o.id)), s);
}

export interface StitchSetParams {
  ids: string[];
  /** Values of the stitch, in the design's units (stitchLimits.ts); not its type (0.stitch.style). */
  patch: Record<string, unknown>;
}

function stitchSet(d: StitchDocument, p: StitchSetParams): StitchDocument {
  const objs = unlockedOf(d, p?.ids);
  if (!p.patch || typeof p.patch !== "object" || Array.isArray(p.patch) || !Object.keys(p.patch).length) return fail("bad_params", "core.cmd.bad_params", { field: "patch" }, "patch");
  if ("type" in p.patch) fail("bad_params", "core.cmd.type_by_style", {}, "patch");
  for (const o of objs) {
    const r = checkStitchPatch(o.stitch, p.patch);
    if (!r.ok) throw new CommandError(r.code, r.reason, r.field);
  }
  // values the objects already have change nothing: no new design, so no undo step (module p, 06/12)
  const patch = p.patch;
  const same = (o: DesignObject) => Object.keys(patch).every((k) => JSON.stringify((o.stitch as unknown as Record<string, unknown>)[k]) === JSON.stringify(patch[k]));
  if (objs.every(same)) return d;
  return withStitchPatch(d, objs.map((o) => o.id), patch as StitchPatch);
}

// ---------------------------------------------------------------------------
// 0.objects.delete, 0.objects.duplicate

/**
 * What 0.objects.delete will do with `ids` (module p, 06/12): the unlocked ones go, the locked ones are
 * skipped, as Delete leaves them. Ids in the design's order; read before running the command to say how
 * many were skipped. Refused as the command is (no ids, an id not found, all locked).
 */
export function deleteReport(d: StitchDocument, ids: unknown): { deleted: string[]; skipped: string[] } {
  const deleted = unlockedOf(d, ids).map((o) => o.id);
  return { deleted, skipped: objectsOf(d, ids).filter((o) => o.locked).map((o) => o.id) };
}

function deleteObjects(d: StitchDocument, p: { ids: string[] }): StitchDocument {
  return withObjectsDeleted(d, new Set(deleteReport(d, p?.ids).deleted));
}

/** The copies' ids are new (as Duplicate's): the bridge finds them as the objects the step added. */
function duplicateObjects(d: StitchDocument, p: { ids: string[] }): StitchDocument {
  objectsOf(d, p?.ids);
  const { copies, parents, names } = duplicatesOf(d, new Set(p.ids));
  return copies.length ? withObjectsAdded(d, copies, undefined, parents, names) : d;
}

// ---------------------------------------------------------------------------
// 0.object.setThread

export interface SetThreadParams {
  ids: string[];
  /** A thread of the design, or a colour (#rrggbb): the design's thread of that colour, or a new one. */
  thread?: string;
  color?: string;
  /** The new thread's name (else the colour). */
  name?: string;
}

function setThread(d: StitchDocument, p: SetThreadParams): StitchDocument {
  const objs = unlockedOf(d, p?.ids);
  if ((p.thread === undefined) === (p.color === undefined)) fail("bad_params", "core.cmd.thread_or_color", {}, "thread");
  let doc = d;
  let id = p.thread;
  if (id !== undefined) {
    if (!d.threads.some((x) => x.id === id)) fail("not_found", "core.cmd.thread_not_found", { id: String(id) }, "thread");
  } else {
    if (typeof p.color !== "string" || !/^#[0-9a-fA-F]{6}$/.test(p.color)) fail("bad_params", "core.cmd.bad_color", { color: String(p.color) }, "color");
    const r = withThreadOfColor(d, p.color!, p.name?.trim() || undefined, uid("t"));
    doc = r.doc;
    id = r.id;
  }
  const ids = new Set(objs.map((o) => o.id));
  return { ...doc, objects: doc.objects.map((o) => (ids.has(o.id) ? { ...o, thread: id! } : o)) };
}

// ---------------------------------------------------------------------------

export const FILUM_COMMANDS: Command<never>[] = [
  { id: "0.shape.add", label: { it: "Aggiungi forma", en: "Add shape" }, apply: addShape },
  { id: "0.transform", label: { it: "Trasforma", en: "Transform" }, apply: transform },
  { id: "0.stitch.style", label: { it: "Tipo di punto", en: "Stitch style" }, apply: stitchStyle },
  { id: "0.stitch.set", label: { it: "Valori del punto", en: "Stitch values" }, apply: stitchSet },
  { id: "0.objects.delete", label: { it: "Elimina", en: "Delete" }, apply: deleteObjects },
  { id: "0.objects.duplicate", label: { it: "Duplica", en: "Duplicate" }, apply: duplicateObjects },
  { id: "0.object.setThread", label: { it: "Filo", en: "Thread" }, apply: setThread },
  { id: "0.doc.new", label: { it: "Nuovo disegno", en: "New design" }, apply: () => newDesign() },
] as unknown as Command<never>[];

/** Registers the commands; returns the function that removes them. */
export function installFilumCommands(): () => void {
  const offs = FILUM_COMMANDS.map((c) => registerCommand(c));
  return () => offs.forEach((off) => off());
}
