// Module q, Frame Creator: a hoop preset's data as a hoop of the design, and
// whether what is sewn stays inside it. The sewable area is width × height from
// the design's origin, as the program places it: an ellipse, or a rectangle
// with its corners rounded by cornerRadius. Pure functions.

import type { DesignObject, Hoop, PlanData, StitchDocument } from "../../types";
import { FLAG } from "../../types";
import { inHoop } from "../../lib/materials";
import { baseOf } from "../base-presets/base";
import { knownData } from "../preset-files/check";
import type { Data, Preset } from "../preset-files/types";

/** The design's hoop with the standard's fields that the engine does not have yet (SPEC §15, HoopExtra). */
export type FullHoop = Hoop & { cornerRadius?: number; outer?: { width: number; height: number } };

/** Sizes the panel lets one write (mm); 10 is module a's smallest hoop. */
export const SIZE = { min: 10, max: 2000, step: 5 } as const;
export const NEW_HOOP: Data = { name: "", width: 150, height: 150 };
/** What the machine takes as inside (mm), as the export's own check. */
export const TOLERANCE = 0.5;

/** The hoop a design gets; the radius never more than half the shorter side. */
export function hoopOfData(d: Data): FullHoop {
  const k = knownData({ type: "hoop", id: "x", rev: 1, name: "x", data: d }).data as unknown as FullHoop;
  return {
    name: k.name,
    width: k.width,
    height: k.height,
    ...(k.shape === "oval" ? { shape: k.shape } : {}),
    ...(k.cornerRadius ? { cornerRadius: k.cornerRadius } : {}),
    ...(k.outer ? { outer: { width: k.outer.width, height: k.outer.height } } : {}),
  };
}
export const kindOfData = (d: Data): "flat" | "cap" => (d.kind === "cap" ? "cap" : "flat");

/** A field written, or taken away when it says what a hoop without it is already. */
export function withField(d: Data, k: string, v: unknown): Data {
  const { [k]: _old, ...rest } = d;
  const plain = v === undefined || v === "" || (k === "shape" && v === "rect") || (k === "kind" && v === "flat") || (k === "cornerRadius" && v === 0);
  const next = plain ? rest : { ...d, [k]: v };
  // an ellipse has no corners
  if (k === "shape" && v === "oval") delete next.cornerRadius;
  return next;
}

/** The hoop of the design as a preset's data. */
export function dataOfDesign(doc: StitchDocument): Data {
  const h = doc.hoop as FullHoop;
  return { name: h.name, width: h.width, height: h.height, ...(h.shape === "oval" ? { shape: "oval" } : {}), ...(h.cornerRadius ? { cornerRadius: h.cornerRadius } : {}), ...(h.outer ? { outer: { ...h.outer } } : {}), ...(doc.nova?.hoopKind === "cap" ? { kind: "cap" } : {}) };
}

/** The rounded corners' radius that counts, 0 for none. */
export const radiusOf = (h: FullHoop): number => (h.shape === "oval" ? 0 : Math.min(Math.max(h.cornerRadius ?? 0, 0), h.width / 2, h.height / 2));

/** Is the point in one of the four corners that the rounding cuts away? */
export function inCutCorner(h: FullHoop, x: number, y: number, tol = TOLERANCE): boolean {
  const r = radiusOf(h);
  if (!r) return false;
  const dx = Math.max(r - x, x - (h.width - r));
  const dy = Math.max(r - y, y - (h.height - r));
  return dx > 0 && dy > 0 && Math.hypot(dx, dy) > r + tol;
}
export const inside = (h: FullHoop, x: number, y: number, tol = TOLERANCE): boolean => inHoop(h, x, y, tol) && !inCutCorner(h, x, y, tol);

export interface Fit {
  /** Stitches looked at; 0: nothing to say yet. */
  points: number;
  /** Objects with stitches outside, in the design's order; `corner`: only in the rounded corners. */
  out: { id: string; name: string; corner: boolean }[];
  /** Something is outside where it is now, and nothing would be with the design in the hoop's middle. */
  centred: boolean;
}

/** What is sewn against a hoop: every stitch of the plan, at its place (dx, dy: moved there first). */
export function fitOf(doc: StitchDocument, plan: PlanData, h: FullHoop): Fit {
  const { coords, flags, objects } = plan;
  const out = new Map<number, boolean>();
  let [n, x0, y0, x1, y1] = [0, Infinity, Infinity, -Infinity, -Infinity];
  const each = (fn: (x: number, y: number, o: number) => void) => {
    for (let i = 0; i < flags.length; i++) if (!(flags[i] & FLAG.COMMANDS)) fn(coords[2 * i], coords[2 * i + 1], objects[i]);
  };
  each((x, y, o) => {
    n++;
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
    const box = !inHoop(h, x, y, TOLERANCE);
    if (box || inCutCorner(h, x, y)) out.set(o, (out.get(o) ?? true) && !box);
  });
  let centred = out.size > 0;
  if (centred) {
    const [dx, dy] = [h.width / 2 - (x0 + x1) / 2, h.height / 2 - (y0 + y1) / 2];
    each((x, y) => {
      if (centred && !inside(h, x + dx, y + dy)) centred = false;
    });
  }
  const name = (o: DesignObject | undefined) => ({ id: o?.id ?? "", name: o?.name ?? "?" });
  return { points: n, out: [...out].sort(([a], [b]) => a - b).map(([i, corner]) => ({ ...name(doc.objects[i]), corner })), centred };
}

/** A hoop there is already with the same area, its own copy aside. */
export function sameArea(p: Preset, mine: readonly Preset[]): Preset | null {
  const h = hoopOfData(p.data);
  const key = (x: FullHoop) => `${x.width}×${x.height} ${x.shape ?? "rect"} ${radiusOf(x)}`;
  return [...mine, ...baseOf("hoop")].find((x) => x.id !== p.id && key(hoopOfData(x.data)) === key(h) && kindOfData(x.data) === kindOfData(p.data)) ?? null;
}
