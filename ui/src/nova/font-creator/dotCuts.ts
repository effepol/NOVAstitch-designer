// Module 0 (board B228 and B232, human decision-maker, rev 2859): in a lettering, the straight thread to a dot or an accent and back
// from it, where it is longer than the machine sews straight (machine.sewThrough), is cut. A shorter one stays, and so does
// every other letter. A font with its columns divided says it by itself (recipe/joined.ts, withDots); here the others.
//
// - The letters with a dot or an accent, and «?» and «!», by the glyph's name.
// - A sign: a part of the letter that touches no other, small beside the biggest and above or below it.
// - The thread is the engine's own (plan.links, from the end of a piece to the start of the next), where it stays in sight.

import { insideRings } from "../optimizer/cover";
import { outlineOf, type Outline } from "../core/letterGap";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { isLetterLink, linked } from "./lettering";
import type { Planner } from "./recipe/measured";

/** Two pieces nearer than this touch (mm). */
const TOUCH = 0.5;
/** How finely an outline is looked at (mm). */
const STEP = 0.4;
/** A sign is at most this much of the biggest part, and this much of its height may lie beside it. */
const SMALL = 0.7;
const BESIDE = 0.5;
/** The rounding of a length, no tolerance of its own (mm). */
const ROUNDING = 1e-6;

/** «i», «à.fine», «?»: letters with a dot or an accent, by the glyph's name or the character. */
export function hasSign(name: string): boolean {
  const c = name.split(".")[0] || name;
  return /^[ij?!¿¡]$/.test(c) || ([...c.normalize("NFC")].length === 1 && /\p{M}/u.test(c.normalize("NFD")));
}

type Box = [number, number, number, number];
interface Shape {
  lines: Outline[];
  dots: Vec2[];
  box: Box;
}
function shapeOf(o: DesignObject): Shape {
  const lines = outlineOf(o).filter((l) => l.pts.length);
  const dots = lines.flatMap(({ pts }) =>
    pts.flatMap((p, i) => {
      if (!i) return [p];
      const q = pts[i - 1], n = Math.max(1, Math.ceil(Math.hypot(p[0] - q[0], p[1] - q[1]) / STEP));
      return Array.from({ length: n }, (_, k): Vec2 => [q[0] + ((p[0] - q[0]) * (k + 1)) / n, q[1] + ((p[1] - q[1]) * (k + 1)) / n]);
    }),
  );
  return { lines, dots, box: boxOf(dots) };
}
const boxOf = (pts: Vec2[]): Box =>
  pts.reduce<Box>((b, [x, y]) => [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)], [Infinity, Infinity, -Infinity, -Infinity]);
function touches(a: Shape, b: Shape): boolean {
  const reach = TOUCH + Math.max(0, ...a.lines.map((l) => l.past)) + Math.max(0, ...b.lines.map((l) => l.past));
  if (a.box[0] > b.box[2] + reach || b.box[0] > a.box[2] + reach || a.box[1] > b.box[3] + reach || b.box[1] > a.box[3] + reach) return false;
  if (a.dots.some((p) => b.dots.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) <= reach))) return true;
  const inside = (p: Vec2, s: Shape) => insideRings(s.lines.map((l) => l.pts), p);
  return a.dots.some((p) => inside(p, b)) || b.dots.some((p) => inside(p, a));
}

/** For each piece of a letter, the sign it is of (its number, from 1), or 0: the letter's body. */
export function signsOf(objs: DesignObject[]): number[] {
  const links = objs.map((o) => isLetterLink(o)), all = objs.map(shapeOf);
  const shapes = all.map((s, i) => (links[i] ? null : s));
  const part = objs.map((_, i) => i);
  const root = (i: number): number => (part[i] === i ? i : (part[i] = root(part[i])));
  shapes.forEach((a, i) => shapes.forEach((b, k) => k > i && a?.dots.length && b?.dots.length && root(i) !== root(k) && touches(a, b) && (part[root(k)] = root(i))));
  const boxes = new Map<number, Box>();
  shapes.forEach((s, i) => {
    if (!s?.dots.length) return;
    const b = boxes.get(root(i));
    boxes.set(root(i), b ? boxOf([[b[0], b[1]], [b[2], b[3]], [s.box[0], s.box[1]], [s.box[2], s.box[3]]]) : s.box);
  });
  const size = (b: Box) => Math.hypot(b[2] - b[0], b[3] - b[1]);
  const body = [...boxes].sort((a, b) => size(b[1]) - size(a[1]))[0];
  const signs = [...boxes].filter(([, b]) => size(b) <= SMALL * size(body[1]) && Math.min(b[3], body[1][3]) - Math.max(b[1], body[1][1]) <= BESIDE * (b[3] - b[1])).map(([r]) => r);
  // a link of the letter is of the sign it runs in; under the body, of the body
  return objs.map((_, i) => {
    const near = links[i] ? shapes.findIndex((s, k) => s?.dots.length && signs.includes(root(k)) && touches(all[i], s)) : i;
    return near < 0 ? 0 : signs.indexOf(root(near)) + 1;
  });
}

/** The lettering with the thread cut to the signs too far for the machine to sew on, and back from them; none: `objs` itself. */
export async function cutToSigns(objs: DesignObject[], doc: StitchDocument, plan: Planner, sewThrough: number, free: (letter: number) => boolean): Promise<DesignObject[]> {
  const letters = new Map<number, number[]>();
  objs.forEach((o, i) => {
    const l = o.text?.letter;
    if (l !== undefined && free(l) && hasSign(o.text!.glyph ?? "")) letters.set(l, [...(letters.get(l) ?? []), i]);
  });
  const sign = new Map<number, number>();
  for (const [, at] of letters) {
    if (at.length < 2) continue;
    const signs = signsOf(at.map((i) => objs[i]));
    if (signs.some(Boolean)) at.forEach((i, k) => sign.set(i, signs[k]));
  }
  if (!sign.size) return objs;
  const p = await plan({ version: doc.version, name: "", threads: doc.threads, hoop: doc.hoop, fabric: doc.fabric, machine: doc.machine, options: doc.options, objects: objs } as StitchDocument);
  const cut = new Set<number>();
  for (const l of p.links ?? []) {
    const [a, b] = [sign.get(l.from), sign.get(l.to)];
    if (a === undefined || b === undefined || a === b || objs[l.from].text!.letter !== objs[l.to].text!.letter) continue;
    if (l.visible && (l.kind === "sew" || l.kind === "jump") && Math.hypot(l.end[0] - l.start[0], l.end[1] - l.start[1]) > sewThrough + ROUNDING) cut.add(l.from);
  }
  return cut.size ? objs.map((o, i) => (cut.has(i) ? linked([o], "trim")[0] : o)) : objs;
}
