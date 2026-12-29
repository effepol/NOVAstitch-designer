// Module d — «Manual» (the human decision-maker, 02/12): every click is a needle
// penetration. The pure part: the command that makes the object and the check
// of stitches longer than a DST can hold.

import type { DesignObject, StitchDocument, Thread, Vec2 } from "../../types";
import type { Issue } from "../../lib/issues";
import { uid } from "../../lib/geometry";
import { getLanguage, t } from "../core/i18n";
import "./texts";

/** The longest stitch a DST record holds (±121 units of 0.1 mm). */
export const DST_MAX_MM = 12.1;

/** The thread a design without threads gets (as module m's two-rail satin). */
const FIRST_THREAD: Omit<Thread, "id"> = { name: "Cherry", color: "#b3203a", brand: "", code: "" };

export interface ManualParams {
  /** The penetrations, in order (mm). */
  points: Vec2[];
  /** The thread (the active colour); else the design's first, else a new one. */
  thread?: string;
}

export interface LongSegment {
  /** The stitch from points[index] to points[index + 1]. */
  index: number;
  a: Vec2;
  b: Vec2;
  length: number;
}

const dist = (a: Vec2, b: Vec2) => Math.hypot(b[0] - a[0], b[1] - a[1]);

/** The stitches longer than the DST's 12.1 mm (12.1 exactly fits). */
export function longSegments(points: readonly Vec2[]): LongSegment[] {
  const out: LongSegment[] = [];
  for (let i = 0; i + 1 < points.length; i++) {
    const length = dist(points[i], points[i + 1]);
    if (length > DST_MAX_MM + 1e-9) out.push({ index: i, a: points[i], b: points[i + 1], length });
  }
  return out;
}

/** A length for the user: one decimal, the language's decimal mark. */
export const mm = (v: number): string => (getLanguage() === "it" ? v.toFixed(1).replace(".", ",") : v.toFixed(1));

function nextName(objects: readonly DesignObject[], base: string): string {
  let n = 1;
  const names = new Set(objects.map((o) => o.name));
  while (names.has(`${base} ${n}`)) n++;
  return `${base} ${n}`;
}

/**
 * The command d.manual.create: a manual stitch object whose nodes are the
 * points, straight (each node one penetration, nothing subdivided). Fewer
 * than 2 points: the document as it is.
 */
export function manualFromClicks(doc: StitchDocument, params: ManualParams): StitchDocument {
  const points = (params.points ?? []).filter((p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]));
  if (points.length < 2) return doc;
  let threads = doc.threads;
  let thread = params.thread && threads.some((x) => x.id === params.thread) ? params.thread : threads[0]?.id;
  if (!thread) {
    thread = uid("t");
    threads = [...threads, { id: thread, ...FIRST_THREAD }];
  }
  const o: DesignObject = {
    id: uid(),
    name: nextName(doc.objects, t("d.manual.name")),
    thread,
    visible: true,
    locked: false,
    paths: [{ closed: false, nodes: points.map((p) => ({ p: [p[0], p[1]] as Vec2 })) }],
    stitch: { type: "manual" },
    trimAfter: false,
    stopAfter: false,
  };
  return { ...doc, threads, objects: [...doc.objects, o] };
}

/** Issues: every stitch of a manual object over 12.1 mm, at its middle. */
export function manualIssues(doc: StitchDocument): Issue[] {
  const out: Issue[] = [];
  for (const o of doc.objects) {
    // NOVAstitch (module m, B18): a hidden object is not sewn nor exported, so not checked, as every other check
    if (o.stitch.type !== "manual" || o.visible === false) continue;
    o.paths.forEach((sp, k) => {
      for (const l of longSegments(sp.nodes.map((n) => n.p)))
        out.push({
          id: `d.manual.long:${o.id}:${k}.${l.index}`,
          objId: o.id,
          level: "warning",
          title: t("d.manual.issue.title"),
          detail: t("d.manual.issue.detail", { mm: mm(l.length), max: mm(DST_MAX_MM) }),
          at: [(l.a[0] + l.b[0]) / 2, (l.a[1] + l.b[1]) / 2],
        });
    });
  }
  return out;
}
