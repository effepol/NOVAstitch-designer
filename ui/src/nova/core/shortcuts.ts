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

import { drawingTools } from "./registry";
import { t } from "./i18n";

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
  const own = withToolKeys(filum());
  if (!source) return own;
  try {
    return source(own);
  } catch (e) {
    console.error("nova: the shortcut list failed; Filum's is shown", e);
    return own;
  }
}

/** The keys of the modules' drawing tools (03/12), after Filum's tools (its second group), marked with their module. */
function withToolKeys(groups: ShortcutGroup[]): ShortcutGroup[] {
  const rows: ShortcutRow[] = drawingTools()
    .filter((d) => d.key)
    .map((d) => [d.key!.toUpperCase(), t(d.label), d.module]);
  if (!rows.length || groups.length < 2) return rows.length ? [...groups, { group: t("core.shortcuts.tools"), rows }] : groups;
  return groups.map((g, i) => (i === 1 ? { ...g, rows: [...g.rows, ...rows] } : g));
}

/** The command of module l that makes the PDF (the Help menu's item). */
export const SHORTCUTS_PDF_COMMAND = "l.shortcuts.pdf";
