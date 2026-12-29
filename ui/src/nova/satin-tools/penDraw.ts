// NOVAstitch (module m, B138 / B141 / B142, rev 2938–2942): the pen in the tool column, right after Satin, with the
// feather; no key. The canvas draws it with its Bézier pen (registry `draft: "pen"`): points, handles, the width at each
// point with the wheel or [ ]. Enter gives a satin column (pen.ts) with the record to open it again (penRecord.ts).
// A double-click on a column the pen made opens it again with the pen; if another tool changed it since, it asks first
// («Riapri con la penna» / «Lascia com'è»). A design Ottimizza holds stays locked for the pen too (B137): the store
// refuses the change, with its notice.

import { createElement } from "react";
import { Feather } from "lucide-react";
import { activeThreadOf, useStore } from "../../store";
import type { DesignObject, StitchParams } from "../../types";
import { defaultStitch } from "../../lib/geometry";
import { newDraft, type PenDraft } from "../../canvas/penTool";
import { registerDrawingTool, registerObjectDoubleClick, registerPanel } from "../core/registry";
import { blankObject } from "../core/filumObjects";
import { editable, optimizeHolds } from "../core/optimizedLock";
import { tellOrderLocked } from "../core/orderLocked";
import { t } from "../core/i18n";
import { penPaths } from "./pen";
import { penChanged, penRecordOf, penShapeOf, withPenRecord } from "./penRecord";
import { PEN_TOOL, draftShape, openPenDraft, penSession, resetPenSession, setPenSession } from "./penSession";
import { askReopen } from "./penAsk";
import { PenPanel } from "./PenPanel";
import "./texts";

/** The draft finished (Enter, or a click on its last point): a new column, or the one opened again made anew. */
export function finishPenDraft(d: PenDraft): void {
  const s = useStore.getState();
  const shape = draftShape(d);
  const made = penPaths(shape);
  const reopens = penSession().reopens;
  resetPenSession();
  if (!made) return;
  const old = reopens ? s.doc.objects.find((o) => o.id === reopens) : undefined;
  if (old) {
    // the same object, its colour and its stitch values; the column and the record anew
    const next = withPenRecord({ ...old, paths: made.paths }, shape);
    s.commit((doc) => ({ ...doc, objects: doc.objects.map((o) => (o.id === old.id ? next : o)) }));
    s.select([old.id]);
    return;
  }
  let thread = activeThreadOf(s) ?? s.doc.threads[0]?.id;
  if (!thread) thread = s.ensureThread("#b3203a", "Cherry");
  const o = blankObject(useStore.getState().doc, made.paths, { ...defaultStitch("satin"), width: made.width } as StitchParams, t("m.pen.objectName"), thread);
  const withRecord = withPenRecord(o, shape);
  s.addObjects([withRecord]);
  s.select([withRecord.id]);
}

/** Open the pen's column `o` again with the pen: its line, widths, ends and sharp corners in the draft. */
function reopen(o: DesignObject): void {
  const r = penRecordOf(o);
  if (!r) return;
  const s = useStore.getState();
  s.setTool(PEN_TOOL);
  const sh = penShapeOf(r);
  const d = newDraft("pen", s.toolOptions.satin.width);
  d.nodes = sh.line.nodes.map((n) => ({ ...n }));
  d.widths = [...sh.widths];
  setPenSession({ start: sh.start, end: sh.end, sharp: [...(sh.sharp ?? [])], node: null, reopens: o.id });
  openPenDraft(d);
}

/** The double-click on a column of the pen, and the panel's button (true: answered). */
export function reopenPen(o: DesignObject): boolean {
  const r = penRecordOf(o);
  if (!r) return false;
  const doc = useStore.getState().doc;
  if (!editable(doc, o)) {
    // B137: held by Ottimizza, the notice with «De-ottimizza»; padlocked, Filum's own answer (nothing)
    if (optimizeHolds(doc, [o.id])) void tellOrderLocked();
    return true;
  }
  if (!penChanged(o, r)) {
    reopen(o);
    return true;
  }
  void askReopen().then((yes) => {
    const now = useStore.getState().doc.objects.find((x) => x.id === o.id);
    if (yes && now) reopen(now);
  });
  return true;
}

/** The pen's tool and its double-click; returns the function that removes them. */
export function registerPen(): () => void {
  const offs = [
    registerDrawingTool({
      id: PEN_TOOL,
      module: "m",
      label: "m.pen.tool",
      name: "m.pen.name",
      icon: (p: { size?: number }) => createElement(Feather, p),
      after: "satin",
      draft: "pen",
      onPointer: () => {},
      hint: () => t("m.pen.hint"),
      onActivate: () => {
        if (!penSession().reopens) resetPenSession();
      },
      onDeactivate: () => resetPenSession(),
    }),
    registerObjectDoubleClick({ id: "m.pen.reopen", module: "m", order: 1, onDoubleClick: (o) => reopenPen(o) }),
    registerPanel({ id: "m.pen", module: "m", title: "m.pen.panel.tab", order: 71, icon: (p: { size?: number }) => createElement(Feather, p), openWithTool: PEN_TOOL, render: () => createElement(PenPanel) }),
  ];
  return () => offs.forEach((f) => f());
}
