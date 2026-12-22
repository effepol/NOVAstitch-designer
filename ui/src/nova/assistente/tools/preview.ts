// Module p, phase 3 (Architetto 07/12): look_at_design, the picture the model looks at. The design as it is
// now, from the engine's plan (as stitch_count waits for it), drawn as the export's pictures draw it
// (lib/planImage.ts: «realistic» the threads, «simple» flat lines), the whole design or a zone (mm on the
// hoop, or the area marked with Indica), the longest side at most 1024 px (less if asked). Changes nothing.
// The answer carries the PNG; `novastitch mcp` gives it to the model as an image.

import type { PlanData } from "../../../types";
import { FLAG } from "../../../types";
import { CommandError } from "../../core/commands";
import { t } from "../../core/i18n";
import { getIndicated } from "../indica";
import { storePlan, waitForPlan, type PlanSource } from "./plan";
import "../texts";

type Args = Record<string, unknown>;
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

const refuse = (code: string, key: string, vars: Record<string, string | number> = {}, field?: string): never => {
  throw new CommandError(code, t(key, vars), field);
};

/** The longest side of the picture, in pixels (Architetto 07/12: 1024, less if asked). */
export const MAX_PX = 1024;
export const MIN_PX = 64;
/** The bridge carries at most 4 MiB a message (nova-ponte MAX_LINE): the picture in base64 stays under this. */
export const MAX_BASE64 = 3_500_000;
/** A zone keeps the stitches this near it (mm): the long ones that cross its border are drawn whole. */
export const ZONE_PAD = 15;
/** Around the stitches of the whole design (mm). */
const MARGIN = 1;

/** The box of the plan's needle points (mm), or null when it has none. */
export function stitchBox(plan: PlanData): Box | null {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i < plan.flags.length; i++) {
    if (plan.flags[i] & FLAG.COMMANDS) continue;
    const x = plan.coords[2 * i];
    const y = plan.coords[2 * i + 1];
    if (x < x0) x0 = x;
    if (y < y0) y0 = y;
    if (x > x1) x1 = x;
    if (y > y1) y1 = y;
  }
  return x1 < x0 ? null : { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

/**
 * The plan's stitches that touch `zone` (grown by `pad` mm): the other needle points go; a point whose
 * previous one went becomes a jump, so no line is drawn across the part left out. Colour changes and stops
 * stay (they keep the colours of the blocks). The same plan when nothing goes.
 */
export function zonePlan(plan: PlanData, zone: Box, pad = 1): PlanData {
  const n = plan.flags.length;
  const inside = (i: number) => {
    const x = plan.coords[2 * i];
    const y = plan.coords[2 * i + 1];
    return x >= zone.x - pad && x <= zone.x + zone.w + pad && y >= zone.y - pad && y <= zone.y + zone.h + pad;
  };
  const keep: number[] = [];
  const flags: number[] = [];
  let dropped = false;
  for (let i = 0; i < n; i++) {
    const f = plan.flags[i];
    if (f & (FLAG.COLOR_CHANGE | FLAG.STOP)) {
      keep.push(i);
      flags.push(f);
      dropped = true;
      continue;
    }
    // a segment that crosses the zone is drawn: both its ends stay
    const near = inside(i) || (i + 1 < n && inside(i + 1) && !(plan.flags[i + 1] & FLAG.JUMP)) || (i > 0 && inside(i - 1) && !(f & FLAG.JUMP));
    if (!near) {
      dropped = true;
      continue;
    }
    keep.push(i);
    flags.push(dropped ? f | FLAG.JUMP : f);
    dropped = false;
  }
  if (keep.length === n) return plan;
  const coords: number[] = [];
  for (const i of keep) coords.push(plan.coords[2 * i], plan.coords[2 * i + 1]);
  return {
    ...plan,
    coords: Float32Array.from(coords) as unknown as PlanData["coords"],
    flags: Uint8Array.from(flags) as unknown as PlanData["flags"],
    objects: keep.map((i) => (plan.objects as ArrayLike<unknown>)[i]) as unknown as PlanData["objects"],
    uncut: plan.uncut ? { mask: Uint8Array.from(keep.map((i) => plan.uncut!.mask[i])) as unknown as NonNullable<PlanData["uncut"]>["mask"], count: plan.uncut.count } : plan.uncut,
  };
}

/** The picture's frame: the box shown (mm) and its size in pixels, the longest side `maxPx`. */
export function frameOf(box: Box, maxPx: number): { box: Box; width: number; height: number; px_per_mm: number } {
  const long = Math.max(box.w, box.h, 0.1);
  const pxPerMm = maxPx / long;
  return { box, width: Math.max(1, Math.round(box.w * pxPerMm)), height: Math.max(1, Math.round(box.h * pxPerMm)), px_per_mm: pxPerMm };
}

/** Draws the picture: the program's (a canvas in the window), or a test's. */
export interface PictureDeps {
  /** The PNG of `plan` in `frame`: `frame.box` (mm) fills width × height pixels. */
  png(plan: PlanData, kind: "realistic" | "simple", frame: ReturnType<typeof frameOf>): Promise<Uint8Array>;
}

export const windowPicture: PictureDeps = {
  async png(plan, kind, frame) {
    const { renderPicture, canvasPng, planBounds } = await import("../../../lib/planImage");
    // the box renderPicture draws (its own bounds of the needle points)
    const sb = planBounds(plan);
    const out = document.createElement("canvas");
    out.width = frame.width;
    out.height = frame.height;
    const ctx = out.getContext("2d")!;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, frame.width, frame.height);
    if (sb) {
      // the export's picture of the stitches at this scale (1 mm margin), placed where its box lies in the frame
      const pic = renderPicture(plan, { kind, dpi: frame.px_per_mm * 25.4, margin: MARGIN, background: "white", maxSide: 4 * MAX_PX });
      const k = frame.px_per_mm;
      ctx.drawImage(pic, (sb.x - MARGIN - frame.box.x) * k, (sb.y - MARGIN - frame.box.y) * k, (sb.w + 2 * MARGIN) * k, (sb.h + 2 * MARGIN) * k);
    }
    return canvasPng(out);
  },
};

const r2 = (v: number) => Math.round(v * 100) / 100;

function base64(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

export async function lookAtDesign(a: Args, src: PlanSource = storePlan, pic: PictureDeps = windowPicture): Promise<Record<string, unknown>> {
  const maxPx = (a.max_px as number | undefined) ?? MAX_PX;
  const kind = a.kind === "simple" ? "simple" : "realistic";
  const doc = src.doc();
  if (!doc.objects.some((o) => o.visible)) refuse("empty", "p.tool.preview_empty");
  // the zone, checked before waiting for the engine
  let zone: Box | null = null;
  if (a.indicated === true) {
    if (a.area !== undefined) refuse("bad_argument", "p.tool.preview_area_or_indicated", {}, "indicated");
    const ind = getIndicated();
    if (!ind || !("area" in ind)) refuse("no_area", "p.tool.preview_no_area", {}, "area");
    zone = (ind as { area: Box }).area;
  } else if (a.area !== undefined) zone = a.area as Box;
  if (zone) {
    if (zone.w <= 0 || zone.h <= 0) refuse("bad_argument", "p.tool.preview_zone_empty", {}, "area");
    const hw = doc.hoop.width;
    const hh = doc.hoop.height;
    if (zone.x + zone.w <= 0 || zone.y + zone.h <= 0 || zone.x >= hw || zone.y >= hh) refuse("outside_hoop", "p.tool.preview_zone_outside", {}, "area");
  }
  const { plan } = await waitForPlan(((a.wait_seconds as number) ?? 20) * 1000, src);
  const all = stitchBox(plan);
  if (!all) refuse("empty", "p.tool.preview_empty");
  const shown = zone ? zonePlan(plan, zone, ZONE_PAD) : plan;
  const box = zone ?? { x: all!.x - MARGIN, y: all!.y - MARGIN, w: all!.w + 2 * MARGIN, h: all!.h + 2 * MARGIN };
  const frame = frameOf(box, maxPx);
  const png = await pic.png(shown, kind, frame);
  const data = base64(png);
  if (data.length > MAX_BASE64) refuse("too_big", "p.tool.preview_too_big", { px: maxPx }, "max_px");
  return {
    image: { mime_type: "image/png", data },
    kind,
    width: frame.width,
    height: frame.height,
    area_mm: { x: r2(box.x), y: r2(box.y), w: r2(box.w), h: r2(box.h) },
    mm_per_px: r2(1 / frame.px_per_mm),
    bytes: png.length,
  };
}
