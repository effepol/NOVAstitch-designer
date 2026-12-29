// NOVAstitch (module m, B138 / B141 / B143, rev 2938 / 2941): what the pen keeps on the column it made, to open it again:
// nova.ext["app.novastitch.designer.pen"] on the object — the centre line, the widths, the two ends, the sharp corners,
// and the print of the paths it made («shape»). Another program keeps it and does not read it. The only file that reads
// or writes it (B141: `ext` in the object's nova waits for the standard's line, B143). Types only from elsewhere: it is
// imported by lib/geometry.ts.
// - The column is a satin like any other: whatever changes its stitch values leaves the record as it is.
// - A move, turn, mirror or scale moves the line with the paths (transformed in lib/geometry.ts transformObject), so the
//   record still matches.
// - Another tool that changes its paths (nodes, «Dividi e dirigi») leaves the print behind: opening it with the pen then
//   asks first (B142: «Riapri con la penna» / «Lascia com'è»).

import type { DesignObject, PathNode, SubPath, Vec2 } from "../../types";
import type { PenCap, PenShape } from "./pen";

export const PEN_KEY = "app.novastitch.designer.pen";

export interface PenRecord {
  line: PathNode[];
  widths: number[];
  start: PenCap;
  end: PenCap;
  sharp: number[];
  /** The print of the paths the pen made (shapeOf). */
  shape: string;
}

// to the micron, after the 6 decimals a saved file keeps (nova/format, tidyNumber): rounded twice the same way, so a
// column saved and opened again keeps its print (0's numbers: 5, 14, 33 lines in 150 changed without it)
const r3 = (x: number) => Math.round(Number(x.toFixed(6)) * 1000) / 1000;

/** A short print of the paths (FNV-1a of their points to the micron): the same paths give the same print. */
export function shapeOf(paths: readonly SubPath[]): string {
  const text = JSON.stringify(paths.map((sp) => [sp.closed ? 1 : 0, sp.nodes.map((n) => [n.p, n.i ?? null, n.o ?? null].map((v) => (v ? [r3(v[0]), r3(v[1])] : null)))]));
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

const isVec = (v: unknown): v is Vec2 => Array.isArray(v) && v.length === 2 && v.every((x) => typeof x === "number" && Number.isFinite(x));
const isNode = (n: unknown): n is PathNode => {
  const x = n as PathNode;
  return !!x && isVec(x.p) && (x.i === undefined || isVec(x.i)) && (x.o === undefined || isVec(x.o));
};

/** The pen's record on the object, or null (none, or not one the pen could open). */
export function penRecordOf(o: DesignObject): PenRecord | null {
  const r = (o.nova?.ext?.[PEN_KEY] ?? null) as PenRecord | null;
  if (!r || typeof r !== "object" || o.stitch.type !== "satin") return null;
  const caps = ["round", "flat"];
  if (!Array.isArray(r.line) || r.line.length < 2 || !r.line.every(isNode)) return null;
  if (!Array.isArray(r.widths) || r.widths.length !== r.line.length || !r.widths.every((w) => typeof w === "number" && w > 0)) return null;
  if (!caps.includes(r.start) || !caps.includes(r.end) || typeof r.shape !== "string") return null;
  const sharp = Array.isArray(r.sharp) ? r.sharp.filter((i) => Number.isInteger(i) && i > 0 && i < r.line.length - 1) : [];
  return { line: r.line, widths: r.widths, start: r.start, end: r.end, sharp, shape: r.shape };
}

/** The column was changed by another tool since the pen made it (its paths are not the ones the pen left). */
export const penChanged = (o: DesignObject, r: PenRecord): boolean => shapeOf(o.paths) !== r.shape;

/** `o` with the pen's record (`paths` the ones on the object now). */
export function withPenRecord(o: DesignObject, shape: PenShape): DesignObject {
  const rec: PenRecord = { line: shape.line.nodes, widths: shape.widths, start: shape.start, end: shape.end, sharp: shape.sharp ?? [], shape: shapeOf(o.paths) };
  return { ...o, nova: { ...o.nova, ext: { ...o.nova?.ext, [PEN_KEY]: rec } } };
}

/** The record moved with its object (lib/geometry.ts transformObject; `before` the object, `after` it moved): every
 *  point through `map`, the widths times `k` (the square root of the area's scale). The print follows the paths only if
 *  they were still the pen's: a column another tool changed stays changed. */
export function movedPenRecord(before: DesignObject, after: DesignObject, map: (p: Vec2) => Vec2, k: number): DesignObject {
  const r = penRecordOf(after);
  if (!r) return after;
  const line = r.line.map((n) => ({ p: map(n.p), ...(n.i ? { i: map(n.i) } : {}), ...(n.o ? { o: map(n.o) } : {}) }));
  const shape = shapeOf(before.paths) === r.shape ? shapeOf(after.paths) : r.shape;
  return { ...after, nova: { ...after.nova, ext: { ...after.nova?.ext, [PEN_KEY]: { ...r, line, widths: r.widths.map((w) => w * k), shape } } } };
}

/** The pen's shape kept on the object (to open it again). */
export const penShapeOf = (r: PenRecord): PenShape => ({ line: { closed: false, nodes: r.line }, widths: r.widths, start: r.start, end: r.end, sharp: r.sharp });
