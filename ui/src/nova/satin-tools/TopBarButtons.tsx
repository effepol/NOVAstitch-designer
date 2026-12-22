// Zona alta a pulsantini (rev 2344, proposta approvata dal decisore): the buttons the modules register in the title bar
// (Grid, Target, Start and end, Connections, Needle path, Cross, the snaps…) as small icons, the name in the tooltip,
// another colour when on. A button without an icon keeps its words. components/Bars.tsx draws this.

import { createElement, Fragment, useEffect, useState } from "react";
import { useStore } from "../../store";
import { topBarButtons, useRegistry, type ToolbarButtonEntry } from "../core/registry";
import { t, useLanguage } from "../core/i18n";
import { onSnapChange } from "./guide";
import "./texts";

const h = createElement;
const ON = { background: "var(--accent-soft)", color: "var(--accent-text)" };

function Bar({ b }: { b: ToolbarButtonEntry }) {
  const on = !!b.active?.();
  const name = t(b.label);
  const common = { "data-nova": b.module, "data-nova-anchor": b.anchor, onClick: b.run };
  if (!b.icon) return h("button", { ...common, className: "btn sm ghost", title: b.title ? t(b.title) : undefined, style: on ? { color: "var(--accent-text)", fontWeight: "var(--fw-semibold)" } : undefined }, name);
  const badge = b.badge?.() ?? "";
  return h(
    "button",
    {
      ...common,
      className: `btn sm icon nova-bar-icon${on ? " on" : ""}`,
      "aria-label": name,
      "aria-pressed": b.active ? on : undefined,
      title: b.title ? `${name} — ${t(b.title)}` : name,
      style: { ...(badge ? { width: "auto", padding: "0 6px", gap: 3 } : {}), ...(on ? ON : {}) },
    },
    h(b.icon, { size: 15 }),
    badge ? h("span", { style: { fontSize: 10, fontWeight: 600 } }, badge) : null,
  );
}

export function TopBarButtons() {
  useLanguage();
  useRegistry();
  useStore((s) => s.prefs.snapPoints);
  useStore((s) => s.smartGuides);
  const [, again] = useState(0);
  useEffect(() => onSnapChange(() => again((k) => k + 1)), []);
  return h(
    Fragment,
    null,
    ...topBarButtons().map((b) =>
      h(
        Fragment,
        { key: b.id },
        b.group ? h("span", { className: "vsep", style: { margin: "0 4px" } }) : null,
        b.group ? h("span", { className: "nova-bar-group", title: t(b.group.title), "data-nova": b.module, style: { display: "inline-flex", color: "var(--text-3)" } }, h(b.group.icon, { size: 14 })) : null,
        h(Bar, { b }),
      ),
    ),
  );
}
