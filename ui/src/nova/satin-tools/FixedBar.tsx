// Due righe fisse in alto (rev 2329, 2333, 2336, 2338): row 1, always there between the title bar and the context
// bar: align, distribute, mirror and centre in hoop, then the operations between shapes (the selection buttons the
// modules register, module m's Unite, Subtract, Intersect, Exclude, Swap) as symbols only (decisore, 19/12: «solo
// simboli, no scritta»), with their name and tooltip. A button the selection cannot use stays in its place, off.
// Row 2 is Filum's context bar without these buttons (components/Bars.tsx).
// Rev 2338 (decisore, build .1): «Sposta» X / Y in mm after centre in hoop; the shape buttons tell rigaHover where the
// pointer is, so «comanda» / «subisce» show only while it is on one of them.
// The texts are module m's own (the align ones with Filum's words): the row is marked data-nova="m" (rule i.3).

import { createElement, useState } from "react";
import { AlignCenterHorizontal, AlignCenterVertical, AlignEndHorizontal, AlignEndVertical, AlignHorizontalDistributeCenter, AlignStartHorizontal, AlignStartVertical, AlignVerticalDistributeCenter, Crosshair, FlipHorizontal2, FlipVertical2, Move } from "lucide-react";
import { useStore } from "../../store";
import { align, distribute, mirrorSelection } from "../../lib/arrange";
import { centerInHoop, nudge } from "../../lib/actions";
import { Num } from "../../components/ui";
import { runSelectionButton, selectionBarButtons, useRegistry, type SelectionButtonEntry } from "../core/registry";
import { t, useLanguage } from "../core/i18n";
import { setHoveredButton } from "./rigaHover";
import "./texts";

const h = createElement;

/** «Sposta»'s mm, kept while the program runs (the next selection moves by the same amount). */
const moveXY = { x: 0, y: 0 };
export function setMoveXY(x: number, y: number): void {
  moveXY.x = x;
  moveXY.y = y;
}
/** Moves the selection by «Sposta»'s X, Y mm (Y down, as the rulers); locked objects stay; one undo step. */
export function moveBy(): void {
  if (moveXY.x || moveXY.y) nudge(moveXY.x, moveXY.y);
}

function MoveGroup({ off }: { off: boolean }) {
  const [, again] = useState(0);
  const field = (label: string, v: number, set: (v: number) => void) =>
    h("label", { className: "nova-move-field", title: label, style: { display: "flex", alignItems: "center", gap: 3, fontSize: 12 } }, h("span", null, label), h(Num, { value: v, onChange: (n: number) => (set(n), again((k) => k + 1)), unit: t("m.riga.mm"), step: 0.5 }));
  return h(
    "div",
    { className: "seg", role: "group", "aria-label": t("m.riga.move"), style: { display: "flex", alignItems: "center", gap: 6 } },
    field(t("m.riga.move_x"), moveXY.x, (x) => setMoveXY(x, moveXY.y)),
    field(t("m.riga.move_y"), moveXY.y, (y) => setMoveXY(moveXY.x, y)),
    h(Btn, { title: t("m.riga.move"), icon: h(Move, { size: 14 }), run: moveBy, off }),
  );
}

function Btn({ title, icon, run, off }: { title: string; icon: React.ReactNode; run: () => void; off: boolean }) {
  // off: grey like the shape buttons (Filum's .seg buttons have no look of their own when off)
  return h("button", { title, "aria-label": title, disabled: off, onClick: run, style: off ? { opacity: 0.38, cursor: "default" } : undefined }, icon);
}

/** A shape button: its symbol only; off with the module's reason as its tooltip. */
function ShapeBtn({ b, selection }: { b: SelectionButtonEntry; selection: readonly string[] }) {
  let why: string | null;
  try {
    why = selection.length ? (b.enabled ? b.enabled(selection) : null) : "";
  } catch (e) {
    console.error(`nova: selection button "${b.id}" (module "${b.module}") failed to say whether it can be used`, e);
    why = "";
  }
  const name = t(b.label);
  return h(
    "button",
    {
      className: "btn sm icon",
      "aria-label": name,
      disabled: why !== null,
      title: why || (b.title ? t(b.title) : name),
      onClick: () => runSelectionButton(b),
      onMouseEnter: () => setHoveredButton(b.id),
      onMouseLeave: () => setHoveredButton(null),
      onFocus: () => setHoveredButton(b.id),
      onBlur: () => setHoveredButton(null),
      "data-nova": b.module,
    },
    b.icon ? h(b.icon, { size: 15 }) : null,
  );
}

export function FixedBar() {
  useLanguage();
  useRegistry();
  useStore((s) => s.selection);
  // read now, not from the hook's snapshot (the same on screen; also right when drawn outside the window)
  const selection = useStore.getState().selection;
  const n = selection.length;
  const many = n > 1;
  const k = (sel: string, hoop: string) => t(many ? `m.riga.${sel}` : `m.riga.${hoop}`);
  const i = (C: typeof Crosshair) => h(C, { size: 14 });
  const shapes = selectionBarButtons();
  return h(
    "div",
    { className: "contextbar nova-fixed-bar", "data-nova": "m", role: "toolbar", "aria-label": t("m.riga.label") },
    h(
      "div",
      { className: "seg", role: "group", "aria-label": t("m.riga.align") },
      h(Btn, { title: k("align_left_selection", "align_left_hoop"), icon: i(AlignStartVertical), run: () => align("left"), off: !n }),
      h(Btn, { title: k("centre_h_selection", "centre_h_hoop"), icon: i(AlignCenterVertical), run: () => align("hcenter"), off: !n }),
      h(Btn, { title: k("align_right_selection", "align_right_hoop"), icon: i(AlignEndVertical), run: () => align("right"), off: !n }),
      h(Btn, { title: k("align_top_selection", "align_top_hoop"), icon: i(AlignStartHorizontal), run: () => align("top"), off: !n }),
      h(Btn, { title: k("centre_v_selection", "centre_v_hoop"), icon: i(AlignCenterHorizontal), run: () => align("vcenter"), off: !n }),
      h(Btn, { title: k("align_bottom_selection", "align_bottom_hoop"), icon: i(AlignEndHorizontal), run: () => align("bottom"), off: !n }),
    ),
    h(
      "div",
      { className: "seg", role: "group", "aria-label": t("m.riga.distribute") },
      h(Btn, { title: t("m.riga.distribute_h"), icon: i(AlignHorizontalDistributeCenter), run: () => distribute("h"), off: n < 3 }),
      h(Btn, { title: t("m.riga.distribute_v"), icon: i(AlignVerticalDistributeCenter), run: () => distribute("v"), off: n < 3 }),
    ),
    h(
      "div",
      { className: "seg", role: "group", "aria-label": t("m.riga.mirror") },
      h(Btn, { title: t("m.riga.mirror_h"), icon: i(FlipHorizontal2), run: () => mirrorSelection("h"), off: !n }),
      h(Btn, { title: t("m.riga.mirror_v"), icon: i(FlipVertical2), run: () => mirrorSelection("v"), off: !n }),
      h(Btn, { title: t("m.riga.centre_in_hoop"), icon: i(Crosshair), run: centerInHoop, off: !n }),
    ),
    h(MoveGroup, { off: !n }),
    shapes.length > 0 && h("div", { className: "vsep" }),
    ...shapes.map((b) => h(ShapeBtn, { key: b.id, b, selection })),
  );
}
