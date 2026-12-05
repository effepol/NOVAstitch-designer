// The keyboard shortcuts, one list (module 0; Architect, 02/12 evening, «Scorciatoie in PDF e
// menu Aiuto»): the «Keyboard shortcuts» window and module l's PDF read the same groups, so they
// cannot differ. Filum's own list stays in components/Dialogs.tsx (its texts, rule i.3), which
// hands it here; module l sets the source of the single list (Filum's plus the modules'). Rows a
// module adds carry its name: the window marks them data-nova.

/** [keys, what they do] for Filum's rows; [keys, what they do, module] for a module's. */
export type ShortcutRow = [string, string] | [string, string, string];
export interface ShortcutGroup {
  group: string;
  rows: ShortcutRow[];
}

import { drawingTools, type DrawingToolEntry } from "./registry";
import { getLanguage, t } from "./i18n";
import { useStore } from "../../store";
import { DEFAULT_PREFS } from "../../lib/prefs";

let filum: () => ShortcutGroup[] = () => [];
let source: ((filum: ShortcutGroup[]) => ShortcutGroup[]) | null = null;

/** Filum's list (components/Dialogs.tsx gives it once, when it loads). */
export function setFilumShortcuts(fn: () => ShortcutGroup[]): void {
  filum = fn;
}

/** The single list's source (module l): it gets Filum's groups and returns the whole list. Returns the function that removes it. */
export function setShortcutSource(fn: (filum: ShortcutGroup[]) => ShortcutGroup[]): () => void {
  source = fn;
  return () => {
    if (source === fn) source = null;
  };
}

/** The list the window and the PDF show: the source's, else Filum's. A source that fails: Filum's. */
export function shortcutGroups(): ShortcutGroup[] {
  const own = withNudgeSteps(withToolKeys(filum()));
  if (!source) return own;
  try {
    return source(own);
  } catch (e) {
    console.error("nova: the shortcut list failed; Filum's is shown", e);
    return own;
  }
}

/**
 * The arrow keys' steps set in the Preferences (correzioni della build 0.3.0-3, 03/12): Filum's rows say
 * 0.5 mm (5 mm) and 0.1 mm (1 mm); at the default steps they stay as they are, with other steps the values.
 */
export function withNudgeSteps(groups: ShortcutGroup[]): ShortcutGroup[] {
  const p = useStore.getState().prefs;
  const n = (v: number) => v.toLocaleString(getLanguage());
  const rows: [string, string, "nudge" | "nodeNudge", "nudgeBig" | "nodeNudgeBig"][] = [
    [t("filum.finestre.nudge_0_5_mm_5"), "core.shortcuts.nudge", "nudge", "nudgeBig"],
    [t("filum.finestre.nudge_the_points_0_1"), "core.shortcuts.nudge_points", "nodeNudge", "nodeNudgeBig"],
  ];
  const swap = new Map(rows.filter(([, , s, b]) => p && (p[s] !== DEFAULT_PREFS[s] || p[b] !== DEFAULT_PREFS[b])).map(([text, key, s, b]) => [text, t(key, { mm: n(p[s]), big: n(p[b]) })]));
  if (!swap.size) return groups;
  return groups.map((g) => ({ ...g, rows: g.rows.map((r) => (swap.has(r[1]) ? ([r[0], swap.get(r[1])!, ...r.slice(2)] as ShortcutRow) : r)) }));
}

/** Filum's row of a tool a module's tool can replace (registry REPLACEABLE_TOOLS, 05/12). */
const REPLACED_ROWS: Record<string, string> = { guides: "filum.finestre.stitch_direction_draw_guide_lines" };

/** The keys of the modules' drawing tools (03/12), after Filum's tools (its second group), marked with their module.
 *  A tool in place of a Filum tool (05/12) takes that tool's row, where it was. */
function withToolKeys(groups: ShortcutGroup[]): ShortcutGroup[] {
  const rowOf = (d: DrawingToolEntry): ShortcutRow => [d.key!.toUpperCase(), t(d.label), d.module];
  for (const d of drawingTools().filter((d) => d.key && d.replaces && REPLACED_ROWS[d.replaces])) {
    const text = t(REPLACED_ROWS[d.replaces!]);
    groups = groups.map((g) => ({ ...g, rows: g.rows.map((r) => (r[1] === text && r.length === 2 ? rowOf(d) : r)) }));
  }
  const placed = new Set(groups.flatMap((g) => g.rows.filter((r) => r.length === 3).map((r) => `${r[2]}|${r[1]}`)));
  const rows: ShortcutRow[] = drawingTools()
    .filter((d) => d.key && !placed.has(`${d.module}|${t(d.label)}`))
    .map(rowOf);
  if (!rows.length || groups.length < 2) return rows.length ? [...groups, { group: t("core.shortcuts.tools"), rows }] : groups;
  return groups.map((g, i) => (i === 1 ? { ...g, rows: [...g.rows, ...rows] } : g));
}

/** The command of module l that makes the PDF (the Help menu's item). */
export const SHORTCUTS_PDF_COMMAND = "l.shortcuts.pdf";
