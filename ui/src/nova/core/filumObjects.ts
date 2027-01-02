// Module 0 (05/12): the pure parts of Filum's canvas tools that make a new object, shared by the canvas
// (canvas/Canvas.tsx) and the named commands the assistant uses (filumCommands.ts): the same object,
// with the same name, from the shape tool or from a command.

import { ellipsePath, rectPath, uid, type Box } from "../../lib/geometry";
import { shapeToolPath } from "../../lib/shapeOps";
import type { DesignObject, StitchDocument, StitchParams, SubPath } from "../../types";
import { t as coreT } from "./i18n";

/** The next free «<base> <n>» among the objects. */
export function nextName(objs: DesignObject[], base: string): string {
  let n = 1;
  while (objs.some((o) => o.name === `${base} ${n}`)) n++;
  return `${base} ${n}`;
}

export interface ShapeOptions {
  kind: "rect" | "polygon" | "star";
  radius: number;
  sides: number;
  inner: number;
}

/** What the shape tool draws in a box: the path and the name's base (in the current language). */
export function shapeToolObject(kind: "rect" | "ellipse", b: Box, so: ShapeOptions): { path: SubPath; name: string } {
  const path = kind === "rect" ? (so.kind !== "rect" || so.radius > 0 ? shapeToolPath(so.kind, b, so) : rectPath(b.x, b.y, b.w, b.h)) : ellipsePath(b.x + b.w / 2, b.y + b.h / 2, b.w / 2, b.h / 2);
  // NOVAstitch (03/12): the new object's name in the current language
  const name = kind === "ellipse" ? coreT("core.names.ellipse") : so.kind === "polygon" ? coreT("core.names.polygon", { n: so.sides }) : so.kind === "star" ? coreT("core.names.star", { n: so.sides }) : so.radius > 0 ? coreT("core.names.rounded_rectangle") : coreT("core.names.rectangle");
  return { path, name };
}

/** A new object as the canvas tools make it: visible, unlocked, named «<base> <n>». */
export function blankObject(doc: StitchDocument, paths: SubPath[], stitch: StitchParams, base: string, thread: string, id: string = uid()): DesignObject {
  return {
    id,
    name: nextName(doc.objects, base),
    thread,
    visible: true,
    locked: false,
    paths,
    stitch,
    trimAfter: false,
    stopAfter: false,
  };
}
