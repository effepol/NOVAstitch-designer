// Module b, part 2: the bar buttons «Start and end» and «Connections» and the
// two canvas layers they turn on, all through module 0's registry.

import { planOf, useStore } from "../../store";
import { registerCanvasLayer, registerToolbarButton, type ToolbarButtonEntry } from "../core/registry";
import { movingGroup, registerGroupEnds } from "./groupEnds";
import { movingLettering, registerLetterEnds } from "./letters";
import { branches, stillDoc } from "./branch";
import { connectionAt, connectionsOf, drawConnections, drawMarks, drawNeighbors, neighborPointsOf, startEndMarksOf } from "./overlay";
import { currentMode } from "../core/mode";
import type { Vec2 } from "../../types";
import { currentDrafts } from "../core/writing"; // NOVAstitch (module q, data, Architect, B69)
import { linkChoice } from "./commands";
import { linkMenu } from "./SequencePanel";
import { openMenu } from "./menuHost";
import { focusRow } from "./events";
import { isOn, onViewOptions, toggleOption, type ViewOption } from "./view";
import { Flag, Spline } from "lucide-react"; // NOVAstitch (module m, rev 2344): the title bar's icons

/** The plan of the document on screen (a stale plan of another document is not drawn); while the design is dragged, the document before the drag (stillDoc). */
function current() {
  const doc = stillDoc();
  const plan = useStore.getState().plan;
  return { doc, plan: planOf.get(doc) ?? (plan && fits(plan.objects, doc.objects.length) ? plan : null) };
}

/** NOVAstitch (module q, data, Architect, B69): a lettering being edited shows its shapes only: no pin, no connection. */
const written = (doc: ReturnType<typeof stillDoc>) => {
  const groups = new Set(currentDrafts().map((d) => d.group));
  return (id: string) => groups.size > 0 && groups.has(doc.objects.find((o) => o.id === id)?.text?.group ?? "");
};

/** While the new plan is computed, the last one is drawn if its objects still exist. */
function fits(objects: Uint32Array, n: number): boolean {
  for (let i = 0; i < objects.length; i++) if (objects[i] >= n && objects[i] !== 0xffffffff) return false;
  return true;
}

const BUTTONS: { option: ViewOption; entry: Omit<ToolbarButtonEntry, "run" | "active"> }[] = [
  { option: "startEnd", entry: { id: "b.startEnd", module: "b", icon: Flag, label: "b.view.startEnd", title: "b.view.startEnd.title", order: 30 } },
  { option: "links", entry: { id: "b.links", module: "b", icon: Spline, label: "b.view.links", title: "b.view.links.title", order: 40 } },
];

/**
 * The connection under a click: only with «Connections» on, the selection tool and the
 * left button (the canvas sends only those), within the line's tolerance, in Studio.
 */
function clicked(p: Vec2, scale: number) {
  if (currentMode() === "assisted") return null;
  const { doc, plan } = current();
  if (!plan) return null;
  return connectionAt(connectionsOf(doc, plan), p, { scale, linksOn: isOn("links"), tool: useStore.getState().tool, button: 0 });
}

/** Registers the buttons and the layers; returns the function that removes them. */
export function registerCanvasViews(): () => void {
  // a button is registered again when its option changes: the bar re-reads the registry and shows it on or off
  const offs = new Map<string, () => void>();
  const addButtons = () => {
    for (const { option, entry } of BUTTONS) {
      offs.get(entry.id)?.();
      offs.set(entry.id, registerToolbarButton({ ...entry, run: () => void toggleOption(option), active: () => isOn(option) }));
    }
  };
  addButtons();
  const offOptions = onViewOptions(addButtons);
  const offLinks = registerCanvasLayer({
    id: "b.links",
    module: "b",
    order: 10,
    visible: () => isOn("links"),
    draw: (ctx, info) => {
      if (!isOn("links")) return;
      const { doc, plan } = current();
      const off = written(doc);
      if (plan) drawConnections(ctx, connectionsOf(doc, plan).filter((c) => !off(c.objId ?? "")), info.scale);
    },
    // a click on a connection line (Studio): the menu Trim / Jump / Sew through / Automatic
    hit: (p, info) => !!clicked(p, info.scale),
    onClick: (p, info, x, y) => {
      const c = clicked(p, info.scale);
      const o = c && useStore.getState().doc.objects.find((x) => x.id === c.objId);
      if (!o) return;
      focusRow(o.id);
      openMenu(linkMenu(o.id, linkChoice(o)), x, y);
    },
  });
  const offMarks = registerCanvasLayer({
    id: "b.startEnd",
    module: "b",
    order: 11,
    draw: (ctx, info) => {
      if (!isOn("startEnd")) return;
      const { doc, plan } = current();
      // a group's pin being dragged: drawn by its handles only
      const g = movingGroup();
      const b = g ? branches(doc).find((x) => x.g.id === g) : undefined;
      // a letter's pin being dragged: drawn by the lettering's pins only
      const lt = movingLettering();
      const inMoving = (id: string) => !!lt && doc.objects.find((o) => o.id === id)?.text?.group === lt;
      const off = written(doc);
      drawMarks(ctx, startEndMarksOf(doc, plan).filter((m) => (!b || !b.ids.includes(m.objId)) && !inMoving(m.objId) && !off(m.objId)), info.scale);
    },
  });
  // the selected object's neighbours in sewing order: where the one before ends, where the next starts
  const offNeighbors = registerCanvasLayer({
    id: "b.neighbors",
    module: "b",
    order: 12,
    draw: (ctx, info) => {
      const { doc, plan } = current();
      const off = written(doc);
      drawNeighbors(ctx, neighborPointsOf(doc, plan, useStore.getState().selection.filter((id) => !off(id))), info.scale);
    },
  });
  // the selected «Dividi e dirigi» group's S and E, to drag (branching invisible to the user)
  const offGroupEnds = registerGroupEnds();
  // the selected lettering's S and E, one pair per letter (module k's lettering «a rami»)
  const offLetterEnds = registerLetterEnds();
  return () => {
    offLetterEnds();
    offGroupEnds();
    offNeighbors();
    offOptions();
    offLinks();
    offMarks();
    for (const off of offs.values()) off();
  };
}
