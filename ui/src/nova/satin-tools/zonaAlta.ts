// Zona alta a pulsantini (rev 2344, proposta approvata dal decisore): the snaps in the title bar's zone, after a
// magnet, each on/off like View ▸ «Aggancia a» (which stays): guides, nodes, grid, objects' edges and centres, hoop.

import { CircleDot, Frame, LayoutGrid, Magnet, Ruler, Shapes } from "lucide-react";
import { useStore } from "../../store";
import { registerToolbarButton, type ToolbarButtonEntry } from "../core/registry";
import { setSnapOn, snapOn } from "./guide";

const now = () => useStore.getState();
type Snap = { key: "guides" | "nodes" | "grid" | "objects" | "hoop"; icon: ToolbarButtonEntry["icon"]; on: () => boolean; flip: () => void };
const SNAPS: Snap[] = [
  { key: "guides", icon: Ruler, on: () => snapOn().guides, flip: () => setSnapOn({ guides: !snapOn().guides }) },
  { key: "nodes", icon: CircleDot, on: () => now().prefs.snapPoints, flip: () => now().setPrefs({ snapPoints: !now().prefs.snapPoints }) },
  { key: "grid", icon: LayoutGrid, on: () => snapOn().grid, flip: () => setSnapOn({ grid: !snapOn().grid }) },
  { key: "objects", icon: Shapes, on: () => now().smartGuides, flip: () => now().set({ smartGuides: !now().smartGuides }) },
  { key: "hoop", icon: Frame, on: () => snapOn().hoop, flip: () => setSnapOn({ hoop: !snapOn().hoop }) },
];

/** The five snap buttons (after the other modules' buttons, order 70–74); returns the function that removes them. */
export function registerSnapButtons(): () => void {
  const offs = SNAPS.map((s, i) =>
    registerToolbarButton({
      id: `m.snap.${s.key}`,
      module: "m",
      order: 70 + i,
      label: `m.snap.${s.key}`,
      title: "m.snap.menu",
      icon: s.icon,
      run: s.flip,
      active: s.on,
      ...(i === 0 ? { group: { icon: Magnet, title: "m.snap.menu" } } : {}),
    }),
  );
  return () => offs.forEach((off) => off());
}
