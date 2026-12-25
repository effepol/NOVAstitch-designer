// Module p, tool read_design: what the model needs to work on the open design, in mm on the hoop (x to the
// right, y down, 0,0 the hoop's top-left corner). Threads, objects (id, name, stitch and its style card,
// box, inside_hoop), the selection, the user's mark («Indica»), the stitch styles, whether Undo and Redo can go.
// Changes nothing.

import { useStore } from "../../../store";
import { objectBounds } from "../../../lib/geometry";
import { allStitchStyles, hasClosedPath, isFillStyle } from "../../../components/StitchPanel";
import type { DesignObject, Hoop, StitchDocument } from "../../../types";
import { inHoop } from "../../../lib/materials";
import { getIndicated } from "../indica";
import { sewingOf } from "./order";
import { varietyOf } from "./varieties";
import { underlayOf } from "./underlay";
import { letterings } from "./text";
import { splitGroups } from "./split";
import { cornerTypes } from "../../satin-tools/corners";
import { splitGroupOf } from "../../satin-tools/group";
import { suggestedOf } from "./importSvg";

const r2 = (v: number) => Math.round(v * 100) / 100;

export function styleOf(o: DesignObject): string | null {
  return allStitchStyles().find((s) => s.matches(o.stitch))?.id ?? null;
}

export function boxOf(o: DesignObject): { x: number; y: number; w: number; h: number } | null {
  const b = objectBounds(o);
  return b ? { x: r2(b.x), y: r2(b.y), w: r2(b.w), h: r2(b.h) } : null;
}

/**
 * The sharp corners of a satin, or of the «Dividi e dirigi» group it is a piece of, as module m's «Angoli»
 * buttons see them (contract rev 2205): each with its number (from 0, the order of the shape's nodes; the
 * buttons say «Angolo 1 di N» for corner 0), the node it sits on and its type: normal, mitred, capped,
 * overlap, free (its lines are ordinary lines, «Rendi modificabile») or none (its stitches follow lines away from
 * it; a satin with no line at all is normal, rev 2270).
 */
export function cornerList(doc: StitchDocument, id: string): { corner: number; type: string; path: number | null; node: number | null }[] {
  return cornerTypes(doc, id).map((c) => ({ corner: c.index, type: c.kind ?? "none", path: c.node?.path ?? null, node: c.node?.node ?? null }));
}

/**
 * Is the object on the hoop? As the export dialog sees it (its only true block, «outside the hoop»): its box
 * within the hoop, 0.5 mm of slack; on an oval hoop also each node (the export checks the stitches: here the
 * nodes stand for them, close enough to warn). Battery of 07/12: the model says so and proposes to centre
 * or reduce the design (digitizer's rules).
 */
export function insideHoop(o: DesignObject, hoop: Hoop = useStore.getState().doc.hoop): boolean {
  const b = objectBounds(o);
  if (!b) return true;
  if (b.x < -0.5 || b.y < -0.5 || b.x + b.w > hoop.width + 0.5 || b.y + b.h > hoop.height + 0.5) return false;
  return hoop.shape !== "oval" || o.paths.every((sp) => sp.nodes.every((n) => inHoop(hoop, n.p[0], n.p[1], 0.5)));
}

/** The visible objects off the hoop, by id: what the export would block. */
export const offHoop = (d = useStore.getState().doc): string[] => d.objects.filter((o) => o.visible && !insideHoop(o, d.hoop)).map((o) => o.id);

const satinCorners = (d: StitchDocument, id: string) => {
  const corners = cornerList(d, id);
  return corners.length ? { corners } : {};
};

export function readDesign(): Record<string, unknown> {
  const s = useStore.getState();
  const d = s.doc;
  return {
    name: d.name,
    file: s.filePath ? s.filePath.split(/[\\/]/).pop() : null,
    saved: s.saved,
    units: "mm",
    hoop: { name: d.hoop.name, width: d.hoop.width, height: d.hoop.height, shape: d.hoop.shape ?? "rect" },
    inside_hoop: offHoop(d).length === 0,
    // module m's guides from the rulers (rev 2336), read only (rev 2356): x a vertical line, y a horizontal one, in mm
    guides: (d.nova?.guides ?? []).map((g) => ({ axis: g.axis, at: Math.round(g.at * 100) / 100 })),
    threads: d.threads.map((th) => ({ id: th.id, name: th.name, color: th.color })),
    objects: d.objects.map((o) => ({
      id: o.id,
      name: o.name,
      thread: o.thread,
      stitch: o.stitch.type,
      style: styleOf(o),
      // a tracciato from an SVG (stitch "none", #490): the stitch the import would give (rev 2357)
      ...(suggestedOf(o) ? { suggested: suggestedOf(o) } : {}),
      closed: hasClosedPath(o),
      box: boxOf(o),
      inside_hoop: insideHoop(o, d.hoop),
      locked: o.locked,
      visible: o.visible,
      values: o.stitch,
      ...sewingOf(o),
      variety: varietyOf(o.stitch, o),
      underlay: underlayOf(o.stitch),
      // a satin's corners (a group's are in split_groups)
      ...(o.stitch.type === "satin" && !splitGroupOf(d, o.id) ? satinCorners(d, o.id) : {}),
    })),
    letterings: letterings(d.objects),
    split_groups: splitGroups(d),
    selection: s.selection,
    indicated: getIndicated(),
    styles: allStitchStyles().map((st) => ({ id: st.id, name: st.label, closed_shapes_only: isFillStyle(st) })),
    can_undo: s.past.length > 0,
    can_redo: s.future.length > 0,
  };
}
