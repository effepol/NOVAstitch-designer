// Arranging and object commands: align / distribute, mirror,
// wreath and kaleidoscope copies, mirror-merge, copy / paste stitch
// properties, select similar, colour blending, appliqué and outlines.
// A lettering (objects sharing a text group) always acts as one unit.

import { copiesOf } from "../nova/core/optimizedLock";
import { t, tn } from "../nova/i18n/filum";
import { shapeBoolean, shapeBooleanLook } from "../nova/core/registry";
import { engine } from "../engine/client";
import { useStore } from "../store";
import type { DesignObject, StitchDocument, StitchParams, SubPath, Vec2 } from "../types";
import { gatherAtTop, groupInfo, isFixedMember, nextGroupName, pruneGroups } from "./layerRows";
import { chainOf, commonGroup, groupsOf, objectsIn, parentOf, parentsOf, selectedUnits, topGroupOf, withParent } from "./groups";
import { defaultApplique, defaultFill, defaultRunning, defaultSatin, normAngle, objectBounds, rotateAbout, satinRailIndices, scaleAbout, transformObject, translateMat, uid, unionBoxes, type Box } from "./geometry";
import { freshCopies, placeCopies, threadsOf } from "./copies";
import { pastedStitchDoc } from "./fillLayers";
// NOVAstitch (module m, B18): the Sequence's two refusals for a new order (locked objects, Ottimizza's order)
import { optimizedIds } from "../nova/core/optimizedRows";
import { tellOrderLocked } from "../nova/core/orderLocked";
import { userCount } from "../nova/satin-tools/userCount"; // NOVAstitch (module m, B117 point 2)

type Mat = [number, number, number, number, number, number];

const store = () => useStore.getState();

/** Selected objects grouped into units (a lettering is one unit). */
function units(doc: StitchDocument, ids: string[]): DesignObject[][] {
  const out = new Map<string, DesignObject[]>();
  for (const o of doc.objects) {
    if (!ids.includes(o.id) || o.locked) continue;
    const k = topGroupOf(doc, o) ?? o.text?.group ?? o.id;
    if (!out.has(k)) out.set(k, []);
    out.get(k)!.push(o);
  }
  return [...out.values()];
}

const boxOf = (objs: DesignObject[]) => unionBoxes(objs.map(objectBounds));

function applyToUnits(moves: Map<DesignObject[], Mat>, label: string) {
  const s = store();
  const byId = new Map<string, Mat>();
  for (const [u, m] of moves) for (const o of u) byId.set(o.id, m);
  if (!byId.size) return;
  s.commit((d) => ({ ...d, objects: d.objects.map((o) => (byId.has(o.id) ? transformObject(o, byId.get(o.id)!) : o)) }));
  void label;
}

// ---------------------------------------------------------------------------
// Align & distribute

export type AlignMode = "left" | "hcenter" | "right" | "top" | "vcenter" | "bottom";

/**
 * Align the selected units. With one unit (or `toHoop`) they align to the
 * hoop, otherwise to the selection's bounding box.
 */
export function align(mode: AlignMode, toHoop = false) {
  const s = store();
  const us = units(s.doc, s.selection);
  if (!us.length) return;
  const ref: Box = toHoop || us.length === 1 ? { x: 0, y: 0, w: s.doc.hoop.width, h: s.doc.hoop.height } : boxOf(us.flat())!;
  const moves = new Map<DesignObject[], Mat>();
  for (const u of us) {
    const b = boxOf(u);
    if (!b) continue;
    let dx = 0;
    let dy = 0;
    if (mode === "left") dx = ref.x - b.x;
    if (mode === "hcenter") dx = ref.x + ref.w / 2 - (b.x + b.w / 2);
    if (mode === "right") dx = ref.x + ref.w - (b.x + b.w);
    if (mode === "top") dy = ref.y - b.y;
    if (mode === "vcenter") dy = ref.y + ref.h / 2 - (b.y + b.h / 2);
    if (mode === "bottom") dy = ref.y + ref.h - (b.y + b.h);
    if (Math.abs(dx) > 1e-9 || Math.abs(dy) > 1e-9) moves.set(u, translateMat(dx, dy) as Mat);
  }
  applyToUnits(moves, "Align");
}

/** Equal gaps between the selected units (needs three or more). */
export function distribute(axis: "h" | "v") {
  const s = store();
  const us = units(s.doc, s.selection)
    .map((u) => ({ u, b: boxOf(u)! }))
    .filter((x) => x.b);
  if (us.length < 3) {
    s.toast(t("filum.messaggi.select_three_or_more_objects"));
    return;
  }
  const pos = (b: Box) => (axis === "h" ? b.x : b.y);
  const size = (b: Box) => (axis === "h" ? b.w : b.h);
  us.sort((a, b) => pos(a.b) - pos(b.b));
  const first = us[0].b;
  const last = us[us.length - 1].b;
  const total = pos(last) + size(last) - pos(first);
  const gap = (total - us.reduce((n, x) => n + size(x.b), 0)) / (us.length - 1);
  const moves = new Map<DesignObject[], Mat>();
  let cursor = pos(first);
  for (const { u, b } of us) {
    const d = cursor - pos(b);
    if (Math.abs(d) > 1e-9) moves.set(u, (axis === "h" ? translateMat(d, 0) : translateMat(0, d)) as Mat);
    cursor += size(b) + gap;
  }
  applyToUnits(moves, "Distribute");
}

// ---------------------------------------------------------------------------
// Mirror, wreath, kaleidoscope, mirror-merge

/** Reflection across the line through `c` at `deg` degrees. */
function reflectMat(c: Vec2, deg: number): Mat {
  const t = (2 * deg * Math.PI) / 180;
  const [a, b, d] = [Math.cos(t), Math.sin(t), -Math.cos(t)];
  // x' = a·(x−cx) + b·(y−cy) + cx ; y' = b·(x−cx) + d·(y−cy) + cy
  return [a, b, b, d, c[0] - a * c[0] - b * c[1], c[1] - b * c[0] - d * c[1]];
}

function rotateMat(c: Vec2, deg: number): Mat {
  const r = (deg * Math.PI) / 180;
  const [co, si] = [Math.cos(r), Math.sin(r)];
  return [co, si, -si, co, c[0] - co * c[0] + si * c[1], c[1] - si * c[0] - co * c[1]];
}

const det = (m: Mat) => m[0] * m[3] - m[1] * m[2];

/**
 * Transform a copy of an object. Mirroring flips the fill angle, inverts a
 * two-rail satin's swapRails (NOVAstitch) and turns a lettering into plain shapes (letters can't be mirrored and stay text).
 */
function transformedCopy(o: DesignObject, m: Mat, rotationDeg: number, axisDeg = 0): DesignObject {
  let c = transformObject(o, m, rotationDeg);
  if (det(m) < 0) {
    // a reflection across an axis at θ turns a fill angle a into −a − 2θ
    if (c.stitch.type === "fill") c = { ...c, stitch: { ...c.stitch, angle: normAngle(-c.stitch.angle - 2 * axisDeg) } };
    // NOVAstitch: a satin's first stitch stays on the same side of the sewing direction (the same
    // slant as the original). Two rails keep their order in a mirror, so swapRails is inverted; a
    // centre line's rails are offsets to its left and right (satin.rs), which a mirror already keeps.
    // start/end set by hand move with `m` (transformObject).
    if (c.stitch.type === "satin" && !c.stitch.multi && satinRailIndices(c.paths))
      c = { ...c, stitch: { ...c.stitch, swapRails: !c.stitch.swapRails } };
    if (c.text) c = { ...c, text: undefined };
  }
  return c;
}

/** Mirror the selection in place. */
export function mirrorSelection(axis: "h" | "v") {
  const s = store();
  if (!boxOf(s.doc.objects.filter((o) => s.selection.includes(o.id) && !o.locked))) return;
  s.commit((d) => mirrorObjects(d, s.selection, axis));
}

/** Objects mirrored about the middle of their box; locked ones stay. NOVAstitch (05/12): for the named commands too. */
export function mirrorObjects(d: StitchDocument, ids: readonly string[], axis: "h" | "v"): StitchDocument {
  const sel = d.objects.filter((o) => ids.includes(o.id) && !o.locked);
  const b = boxOf(sel);
  if (!b) return d;
  const m = (axis === "h" ? scaleAbout(-1, 1, b.x + b.w / 2, b.y + b.h / 2) : scaleAbout(1, -1, b.x + b.w / 2, b.y + b.h / 2)) as Mat;
  return {
    ...d,
    objects: d.objects.map((o) => (sel.includes(o) ? transformedCopy(o, m, 0, axis === "h" ? 90 : 0) : o)),
  };
}

export type RepeatMode = "wreath" | "kaleidoscope" | "mirrorH" | "mirrorV" | "mirrorHV";

export interface RepeatOptions {
  mode: RepeatMode;
  copies: number;
  /** Centre of the arrangement. */
  center: Vec2;
}

/**
 * The centre of a repeat (the dialog's «Centro»): the hoop's, or the selection's. Beside the selection: a wreath or a
 * kaleidoscope turns round a point below it by the radius; a mirror's lines pass beside it, a fifth of the radius
 * away. NOVAstitch (module m, B68): the vertical line of ↔ (and of 4×) went through the selection's middle, the copy
 * on the original; now to its right, as the horizontal one of ↕ is below it.
 */
export function repeatCenter(p: { mode: RepeatMode; around: "hoop" | "radius"; box: { x: number; y: number; w: number; h: number } | null; hoop: { width: number; height: number }; radius: number }): Vec2 {
  const { mode, box, radius } = p;
  if (p.around === "hoop" || !box) return [p.hoop.width / 2, p.hoop.height / 2];
  const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
  if (!mode.startsWith("mirror")) return [cx, cy + radius];
  const off = radius / 5;
  const across = mode === "mirrorH" || mode === "mirrorHV", down = mode === "mirrorV" || mode === "mirrorHV";
  return [cx + (across ? box.w / 2 + off : 0), cy + (down ? box.h / 2 + off : 0)];
}

/** The transforms (besides the identity) a repeat creates. */
export function repeatTransforms(opt: RepeatOptions): { m: Mat; rot: number; axis: number }[] {
  const c = opt.center;
  const n = Math.max(2, Math.round(opt.copies));
  const out: { m: Mat; rot: number; axis: number }[] = [];
  const mirror = (axis: number) => out.push({ m: reflectMat(c, axis), rot: 0, axis });
  if (opt.mode === "wreath" || opt.mode === "kaleidoscope") {
    for (let k = 1; k < n; k++) out.push({ m: rotateMat(c, (360 * k) / n), rot: (360 * k) / n, axis: 0 });
    // mirror images across the axes between the copies (dihedral symmetry)
    if (opt.mode === "kaleidoscope") for (let k = 0; k < n; k++) mirror(90 + (180 * k) / n);
  } else {
    if (opt.mode === "mirrorH" || opt.mode === "mirrorHV") mirror(90);
    if (opt.mode === "mirrorV" || opt.mode === "mirrorHV") mirror(0);
    if (opt.mode === "mirrorHV") out.push({ m: rotateMat(c, 180), rot: 180, axis: 0 });
  }
  return out;
}

/** Copies of the selection arranged around a centre (wreath / kaleidoscope / mirror-merge). */
export function repeatSelection(opt: RepeatOptions): number {
  const s = store();
  const sel = s.doc.objects.filter((o) => s.selection.includes(o.id));
  if (!sel.length) return 0;
  const created: DesignObject[] = [];
  const parents: Record<string, string> = {};
  const names: Record<string, string> = {};
  for (const { m, rot, axis } of repeatTransforms(opt)) {
    // every repeat is a copy of its own: its groups, letterings, gradients and blends
    const fresh = freshCopies(s.doc, copiesOf(s.doc, sel), { inPlace: true }); // NOVAstitch (B140)
    Object.assign(parents, fresh.parents);
    Object.assign(names, fresh.names);
    created.push(...placeCopies(fresh.objects, m, rot, (o, mm, r) => transformedCopy(o, mm, r, axis)));
  }
  s.addObjects(created, undefined, parents, names);
  s.select([...sel.map((o) => o.id), ...created.map((o) => o.id)]);
  return created.length;
}

// ---------------------------------------------------------------------------
// Properties clipboard and select similar

let clip: { stitch: StitchParams; thread: string } | null = null;

export const hasCopiedProperties = () => !!clip;

export function copyProperties() {
  const s = store();
  const o = s.doc.objects.find((x) => x.id === s.selection[0]);
  if (!o) return;
  clip = { stitch: structuredClone(o.stitch), thread: o.thread };
  s.toast(t("filum.messaggi.copied_type_settings_of_name", { type: o.stitch.type, name: o.name }));
}

const hasClosed = (o: DesignObject) => o.paths.some((p) => p.closed && p.nodes.length >= 3);

/** Apply the copied stitch settings (and optionally the colour) to the selection. */
export function pasteProperties(withColor = false) {
  const s = store();
  if (!clip) return s.toast(t("filum.messaggi.copy_an_object_s_properties"));
  const c = clip;
  let n = 0;
  let skipped = 0;
  let selection = s.selection;
  s.commit((d0) => {
    const r = pastedStitchDoc(d0, s.selection, c, withColor);
    n = r.n;
    skipped = r.skipped;
    selection = r.selection;
    return r.doc;
  });
  if (selection.join() !== s.selection.join()) s.select(selection);
  s.toast(tn("filum.messaggi.applied_to_n", n) + (skipped ? tn("filum.messaggi.open_paths_skipped", skipped) : ""));
}

export function selectSimilar(by: "color" | "type" | "both") {
  const s = store();
  const ref = s.doc.objects.find((x) => x.id === s.selection[0]);
  if (!ref) return;
  const ids = s.doc.objects
    .filter((o) => o.visible && !o.locked)
    .filter((o) => (by !== "type" ? o.thread === ref.thread : true) && (by !== "color" ? o.stitch.type === ref.stitch.type : true))
    .map((o) => o.id);
  s.select(ids);
  s.toast(tn("filum.messaggi.n_objects_selected", userCount(s.doc, ids))); // NOVAstitch (module m, B117 point 2)
}

// ---------------------------------------------------------------------------
// Appliqué, outlines (colour blending: the gradient tool, lib/ramp.ts)

/** Turn the selected closed shapes into appliqués (automatic appliqué). */
export function makeApplique() {
  const s = store();
  const ids = s.doc.objects.filter((o) => s.selection.includes(o.id) && !o.text && hasClosed(o)).map((o) => o.id);
  if (!ids.length) return s.toast(t("filum.messaggi.select_a_closed_shape_fill"));
  s.commit((d) => ({
    ...d,
    objects: d.objects.map((o) =>
      ids.includes(o.id)
        ? { ...o, paths: o.paths.filter((p) => p.closed && p.nodes.length >= 3), stitch: { type: "applique", ...defaultApplique() } }
        : o,
    ),
  }));
  s.toast(tn("filum.messaggi.n_appliques", ids.length), "success");
}

export type OutlineKind = "running" | "triple" | "satin" | "fill" | "applique";

export interface OutlineOptions {
  offset: number;
  kind: OutlineKind;
  width: number;
  thread: string;
  /** Behind the selection (sewn first) or on top. */
  behind: boolean;
  /** Join pieces closer than twice this and fill narrow notches (mm; 0 = follow every gap). */
  bridge?: number;
  /** Only the outer edge — no outlines around holes. */
  outerOnly?: boolean;
}

/** Pieces and holes smaller than this (mm²) are not outlined: too small to sew. */
const MIN_OUTLINE_AREA = 1;

/**
 * The outline object for objects `ids` (outlines & offsets;
 * patch borders: bridge gaps, outer edge only). Null when there is nothing to outline.
 */
export async function outlineObject(doc: StitchDocument, ids: string[], opt: OutlineOptions): Promise<DesignObject | null> {
  if (!ids.length) return null;
  const shapes: SubPath[] = await engine.outlineShapes(doc, ids, opt.offset, { bridge: opt.bridge ?? 0, outerOnly: !!opt.outerOnly, minArea: MIN_OUTLINE_AREA });
  if (!shapes.length) return null;
  const stitch: StitchParams =
    opt.kind === "fill"
      ? { type: "fill", ...defaultFill() }
      : opt.kind === "applique"
        ? { type: "applique", ...defaultApplique(), coverWidth: opt.width }
        : opt.kind === "satin"
          ? { type: "satin", ...defaultSatin(), width: opt.width, multi: true }
          : { type: "running", ...defaultRunning(), beanRepeats: opt.kind === "triple" ? 2 : 0 };
  const name = { running: "Outline", triple: "Outline", satin: "Border", fill: "Backing", applique: "Appliqué" }[opt.kind];
  return {
    id: uid(),
    name: `${name} ${opt.offset >= 0 ? "+" : ""}${opt.offset} mm`,
    thread: opt.thread,
    visible: true,
    locked: false,
    paths: shapes,
    stitch,
    trimAfter: false,
    stopAfter: false,
  };
}

/** The design with the outline object placed behind (sewn first) or on top of objects `ids`. */
export function withOutline(d: StitchDocument, ids: string[], o: DesignObject, behind: boolean): StitchDocument {
  const idx = d.objects.map((x, i) => (ids.includes(x.id) ? i : -1)).filter((i) => i >= 0);
  if (!idx.length) return d;
  const at = behind ? Math.min(...idx) : Math.max(...idx) + 1;
  const objects = [...d.objects];
  objects.splice(at, 0, o);
  return { ...d, objects };
}

/** Create the outline around the selection (one undo step). Returns its number of rings. */
export async function createOutline(opt: OutlineOptions): Promise<number> {
  const s = store();
  const ids = s.selection;
  const o = await outlineObject(s.doc, ids, opt);
  if (!o) {
    s.toast(t("filum.messaggi.nothing_to_outline"), "error");
    return 0;
  }
  store().commit((d) => withOutline(d, ids, o, opt.behind));
  store().select([o.id]);
  return o.paths.length;
}

// NOVAstitch (module 0, contract rev 2050): overlapSavings is gone with «Remove hidden stitching»

// ---------------------------------------------------------------------------
// Groups and shape booleans

/**
 * Group the selection: it is then picked, moved and transformed as one (Ctrl+G).
 * The members are gathered in stitch order at the topmost one, so a group is
 * one block in the Layers tab (see lib/layerRows).
 */
export function groupSelection() {
  const s = store();
  // a gradient's or tartan's colour layers go into a group together
  const sel = new Set(s.selection);
  for (const o of s.doc.objects) if (sel.has(o.id) && isFixedMember(o)) for (const x of objectsIn(s.doc, o.group!)) sel.add(x.id);
  const { groups, objects: loose } = selectedUnits(s.doc, sel);
  if (groups.length + loose.length < 2) return s.toast(t("filum.messaggi.select_two_or_more_objects"));
  // NOVAstitch (module m, B18): bringing them together is a new order, refused as the Sequence refuses it
  if (orderRefused(s.doc, sel, gatherAtTop(s.doc.objects, sel))) return;
  const g = uid("g");
  s.commit((d) => {
    // the new group sits in the deepest group that holds everything selected
    const chains = [...groups.map((x) => chainOf(d, parentOf(d, x))), ...loose.map((o) => groupsOf(d, o))];
    const around = chains.some((c) => !c.length) ? undefined : commonGroup(chains);
    let parents = withParent(d.groupParents, g, around);
    for (const x of groups) parents = withParent(parents, x, g);
    const inLoose = new Set(loose.map((o) => o.id));
    const objects = gatherAtTop(
      d.objects.map((o) => (inLoose.has(o.id) ? { ...o, group: g } : o)),
      sel,
    );
    return pruneGroups({ ...d, objects, groupParents: parents, groupNames: { ...d.groupNames, [g]: nextGroupName(d) } });
  });
  s.select([...sel]);
  s.toast(t("filum.messaggi.grouped_v1_items_ctrl_click", { v1: groups.length + loose.length }));
}

/** Ungroup (Ctrl+Shift+G). Gradient colour layers stay one gradient. */
export function ungroupSelection() {
  const s = store();
  const sel = new Set(s.selection);
  const { groups, objects: loose } = selectedUnits(s.doc, sel);
  const roles = groupInfo(s.doc.objects, s.doc.groupNames, s.doc.groupParents);
  // a selected group opens one level: what is in it moves up into the group around it
  const open = groups.filter((g) => roles.get(g)?.role === "group");
  // an object picked inside a group (Ctrl-click) leaves its group
  const out = loose.filter((o) => o.group && !isFixedMember(o));
  if (!open.length && !out.length) return s.toast(t("filum.messaggi.nothing_to_ungroup"));
  s.commit((d) => {
    let parents = d.groupParents;
    let objects = d.objects;
    for (const g of open) {
      const up = parentOf(d, g);
      objects = objects.map((o) => (o.group === g ? { ...o, group: up } : o));
      for (const [c, p] of Object.entries(parents ?? {})) if (p === g) parents = withParent(parents, c, up);
      parents = withParent(parents, g, undefined);
    }
    const leaving = new Set(out.map((o) => o.id));
    objects = objects.map((o) => (leaving.has(o.id) ? { ...o, group: parentOf(d, o.group!) } : o));
    return pruneGroups({ ...d, objects, groupParents: parents });
  });
}

export type ShapeBooleanOp = "unite" | "minusFront" | "intersect" | "exclude";

/**
 * Unite, minus front, intersect or exclude the selected shapes.
 * NOVAstitch (module m, rev 2332): module m's shape operations (nova/core/registry registerShapeBoolean), the same as
 * the selection bar's buttons; Filum's own booleans are gone. Nothing done: the reason, as a message.
 */
export async function combineShapes(op: ShapeBooleanOp) {
  if (await shapeBoolean(op)) return;
  store().toast(shapeBooleanLook(op)?.off || t("filum.messaggi.select_two_or_more_shapes"));
}

// ---- stitch order, rotation, visibility, clipboard -------------------------

/**
 * NOVAstitch (module m, B18, decision rev 2397): a new order for `moved` (the selection) refused as b.reorder refuses it
 * (nova/sequence/commands.ts): a locked object among them that changes place, or, on an optimized design, one of
 * Ottimizza's objects among them, or one put between two of them. Refused: the Sequence's message (the locked one) or
 * its notice «De-ottimizza prima», and true.
 */
function orderRefused(d: StitchDocument, moved: ReadonlySet<string>, objects: readonly DesignObject[]): boolean {
  if (objects.every((o, i) => o.id === d.objects[i]?.id)) return false;
  const at = new Map(d.objects.map((o, i) => [o.id, i]));
  if (objects.some((o, i) => moved.has(o.id) && o.locked && at.get(o.id) !== i)) {
    store().toast(t("core.lock.title"));
    return true;
  }
  const kept = optimizedIds(d);
  if (!kept.size) return false;
  const first = objects.findIndex((o) => kept.has(o.id));
  let last = -1;
  objects.forEach((o, i) => kept.has(o.id) && (last = i));
  if ([...moved].some((id) => kept.has(id)) || objects.some((o, i) => moved.has(o.id) && i > first && i < last)) {
    void tellOrderLocked();
    return true;
  }
  return false;
}

/** The new order of orderSelection (the arithmetic only). */
function orderedFor(d: StitchDocument, sel: ReadonlySet<string>, kind: "front" | "forward" | "backward" | "back"): DesignObject[] {
  {
    const picked = d.objects.filter((o) => sel.has(o.id));
    const rest = d.objects.filter((o) => !sel.has(o.id));
    if (kind === "front") return [...rest, ...picked];
    if (kind === "back") return [...picked, ...rest];
    // one place: each selected object past its unselected neighbour
    const objs = d.objects.slice();
    if (kind === "forward") {
      for (let i = objs.length - 2; i >= 0; i--) if (sel.has(objs[i].id) && !sel.has(objs[i + 1].id)) [objs[i], objs[i + 1]] = [objs[i + 1], objs[i]];
    } else {
      for (let i = 1; i < objs.length; i++) if (sel.has(objs[i].id) && !sel.has(objs[i - 1].id)) [objs[i], objs[i - 1]] = [objs[i - 1], objs[i]];
    }
    return objs;
  }
}

/** Move the selection in the stitch order: front = sewn last (on top). */
export function orderSelection(kind: "front" | "forward" | "backward" | "back") {
  const s = store();
  const sel = new Set(s.selection);
  if (!sel.size) return;
  // NOVAstitch (module m, B18): refused as the Sequence refuses it
  if (orderRefused(s.doc, sel, orderedFor(s.doc, sel, kind))) return;
  s.commit((d) => ({ ...d, objects: orderedFor(d, sel, kind) }));
}

/** Rotate the selection about its centre (90° steps keep satins and fills crisp). */
export function rotateSelection(deg: number) {
  const s = store();
  const sel = s.doc.objects.filter((o) => s.selection.includes(o.id) && !o.locked);
  const b = boxOf(sel);
  if (!b) return;
  const m = rotateAbout(deg, b.x + b.w / 2, b.y + b.h / 2);
  const ids = new Set(sel.map((o) => o.id));
  s.commit((d) => ({ ...d, objects: d.objects.map((o) => (ids.has(o.id) ? transformObject(o, m, deg) : o)) }));
}

/** Hide the selection (it is not sewn either) — or show everything again. */
export function hideSelection() {
  const s = store();
  const ids = new Set(s.selection);
  if (!ids.size) return;
  s.commit((d) => ({ ...d, objects: d.objects.map((o) => (ids.has(o.id) ? { ...o, visible: false } : o)) }));
  s.select([]);
  s.toast(tn("filum.messaggi.hidden_n_objects", ids.size));
}
export function showAll() {
  const s = store();
  const hidden = s.doc.objects.filter((o) => !o.visible).map((o) => o.id);
  if (!hidden.length) return;
  s.commit((d) => ({ ...d, objects: d.objects.map((o) => (o.visible ? o : { ...o, visible: true })) }));
  s.select(hidden);
}
/** Lock the selection (it can't be selected on the canvas) — or unlock everything. */
export function lockSelection() {
  const s = store();
  const ids = new Set(s.selection);
  if (!ids.size) return;
  s.commit((d) => ({ ...d, objects: d.objects.map((o) => (ids.has(o.id) ? { ...o, locked: true } : o)) }));
  s.select([]);
}
export function unlockAll() {
  const s = store();
  const locked = s.doc.objects.filter((o) => o.locked).map((o) => o.id);
  if (!locked.length) return;
  s.commit((d) => ({ ...d, objects: d.objects.map((o) => (o.locked ? { ...o, locked: false } : o)) }));
  s.select(locked);
}

/** Objects on the clipboard (with their threads); also put on the system clipboard as text. */
const CLIP_TAG = "filum/objects:";
let objectClip: { objects: DesignObject[]; threads: StitchDocument["threads"]; groupParents?: Record<string, string>; groupNames?: Record<string, string> } | null = null;
let pastes = 0;

/** The selection as clipboard text (and remembered for Paste). */
export function copySelection(cut = false): string | null {
  const s = store();
  // NOVAstitch (B140): a piece Ottimizza holds is copied as the design before had it
  const objects = copiesOf(s.doc, s.doc.objects.filter((o) => s.selection.includes(o.id)));
  if (!objects.length) return null;
  const used = new Set(objects.flatMap(threadsOf));
  const groups = new Set(objects.flatMap((o) => groupsOf(s.doc, o)));
  const groupNames = Object.fromEntries(Object.entries(s.doc.groupNames ?? {}).filter(([g]) => groups.has(g)));
  objectClip = { objects: structuredClone(objects), threads: s.doc.threads.filter((t) => used.has(t.id)), groupParents: parentsOf(s.doc, objects), groupNames };
  pastes = 0;
  if (cut) {
    s.deleteSelection();
    s.toast(tn("filum.messaggi.cut_n_objects", objects.length));
  }
  return CLIP_TAG + JSON.stringify(objectClip);
}

/** NOVAstitch (module q, data, Architect, B69): the clipboard's text while a copy waits for a lettering to be finished: Paste
 *  in this window takes what was copied, any other window nothing. */
let later: string | null = null;
export const clipLater = (): string => (later = `${CLIP_TAG}${uid("later")}`);

/** Read clipboard text written by copySelection (another window, another design). */
export function clipFromText(text: string | undefined | null): boolean {
  if (!text?.startsWith(CLIP_TAG)) return false;
  if (text === later) return hasClipboard();
  try {
    const c = JSON.parse(text.slice(CLIP_TAG.length));
    if (!Array.isArray(c.objects)) return false;
    if (!objectClip || JSON.stringify(objectClip) !== JSON.stringify(c)) pastes = 0;
    objectClip = c;
    return true;
  } catch {
    return false;
  }
}

export const hasClipboard = () => !!objectClip?.objects.length;

/** Paste the clipboard: new objects, 5 mm further on every paste (in place: where they were). */
export function pasteClipboard(inPlace = false) {
  const s = store();
  if (!objectClip?.objects.length) return;
  const off = inPlace ? 0 : 5 * ++pastes;
  const m = translateMat(off, off);
  // pasted groups, letterings, gradients and blends are new ones of their own (nesting included)
  const fresh = freshCopies({ objects: objectClip.objects, groupParents: objectClip.groupParents, groupNames: objectClip.groupNames }, objectClip.objects);
  const ids = new Set([...s.doc.objects, ...fresh.objects].map((o) => o.id));
  // a clone keeps its link only to an original in this design (or pasted with it)
  const copies = placeCopies(fresh.objects, m).map((c) => (c.clone && !ids.has(c.clone.of) ? { ...c, clone: undefined } : c));
  s.addObjects(copies, objectClip.threads, fresh.parents, fresh.names);
  s.select(copies.map((c) => c.id));
}
