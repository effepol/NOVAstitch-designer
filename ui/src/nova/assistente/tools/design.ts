// Module p, tool read_design: what the model needs to work on the open design, in mm on the hoop (x to the
// right, y down, 0,0 the hoop's top-left corner). Threads, objects (id, name, stitch and its style card,
// box), the selection, the user's mark («Indica»), the stitch styles, whether Undo and Redo can go.
// Changes nothing.

import { useStore } from "../../../store";
import { objectBounds } from "../../../lib/geometry";
import { allStitchStyles, hasClosedPath, isFillStyle } from "../../../components/StitchPanel";
import type { DesignObject } from "../../../types";
import { getIndicated } from "../indica";
import { sewingOf } from "./order";
import { varietyOf } from "./varieties";
import { underlayOf } from "./underlay";
import { letterings } from "./text";
import { splitGroups } from "./split";

const r2 = (v: number) => Math.round(v * 100) / 100;

export function styleOf(o: DesignObject): string | null {
  return allStitchStyles().find((s) => s.matches(o.stitch))?.id ?? null;
}

export function boxOf(o: DesignObject): { x: number; y: number; w: number; h: number } | null {
  const b = objectBounds(o);
  return b ? { x: r2(b.x), y: r2(b.y), w: r2(b.w), h: r2(b.h) } : null;
}

export function readDesign(): Record<string, unknown> {
  const s = useStore.getState();
  const d = s.doc;
  return {
    name: d.name,
    file: s.filePath ? s.filePath.split(/[\\/]/).pop() : null,
    saved: s.saved,
    units: "mm",
    hoop: { name: d.hoop.name, width: d.hoop.width, height: d.hoop.height, shape: d.hoop.shape ?? "rect" },
    threads: d.threads.map((th) => ({ id: th.id, name: th.name, color: th.color })),
    objects: d.objects.map((o) => ({
      id: o.id,
      name: o.name,
      thread: o.thread,
      stitch: o.stitch.type,
      style: styleOf(o),
      closed: hasClosedPath(o),
      box: boxOf(o),
      locked: o.locked,
      visible: o.visible,
      values: o.stitch,
      ...sewingOf(o),
      variety: varietyOf(o.stitch),
      underlay: underlayOf(o.stitch),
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
