// The single list of keyboard shortcuts (Architect, 02/12): module 0 keeps it
// in nova/core/shortcuts.ts, with Filum's rows that components/Dialogs.tsx
// hands over; module l sets its source: Filum's groups, plus
//   - the keys App.tsx binds that Filum's window did not list (Ctrl+Shift+P,
//     Ctrl+Y, Ctrl+\), in Filum's groups, marked as module l's rows;
//   - the Nova modules' keys from module 0's registry (menu items with a key,
//     drawing tools with a key), in a NOVAstitch group, each with its module.
// The «Keyboard shortcuts» window and the PDF (shortcutsLayout.ts) read
// shortcutGroups(): the same list.

import { getLanguage, setLanguage, t, type Language } from "../core/i18n";
import { drawingTools, menuItems } from "../core/registry";
import { setShortcutSource, shortcutGroups, type ShortcutGroup, type ShortcutRow } from "../core/shortcuts";
import { keysShown, t as tf } from "../i18n/filum";
import "./texts";

export { shortcutGroups, type ShortcutGroup, type ShortcutRow };

/** Rows for keys bound in App.tsx and missing from Filum's window: [Filum's group (its key), keys, text key]. */
const ADDED: [string, string, string][] = [
  ["everywhere_group", "Ctrl+Shift+P", "l.keys.palette"],
  ["everywhere_group", "Ctrl+Y", "l.keys.redo"],
  ["view_group", "Ctrl+\\", "l.keys.panels"],
];

/** The source of the single list: Filum's groups in, the whole list out. */
export function shortcutSource(filum: ShortcutGroup[]): ShortcutGroup[] {
  const groups = filum.map((g) => ({ ...g, rows: [...g.rows] }));
  const nova: ShortcutRow[] = [];
  for (const [group, keys, text] of ADDED) {
    const row: ShortcutRow = [keys, t(text), "l"];
    const g = groups.find((x) => x.group === tf(`filum.finestre.${group}`));
    if (g) g.rows.push(row);
    else nova.push(row);
  }
  for (const d of drawingTools()) {
    const key = (d as { key?: string }).key;
    if (key) nova.push([key, t(d.label), d.module]);
  }
  for (const m of menuItems()) if (m.kbd) nova.push([m.kbd, t(m.label), m.module]);
  if (nova.length) groups.push({ group: t("l.keys.novaGroup"), rows: nova });
  return groups;
}

/** Set the source (module l's install); returns the function that takes it away. */
export const installShortcutSource = (): (() => void) => setShortcutSource(shortcutSource);

/** `fn` in `lang` (the PDF has both languages): the language is switched and put back at once, in the same task. */
export function inLanguage<T>(lang: Language, fn: () => T): T {
  const was = getLanguage();
  if (was === lang) return fn();
  setLanguage(lang);
  try {
    return fn();
  } finally {
    setLanguage(was);
  }
}

/** The list in `lang`, its keys as the window shows them (keysShown: Shift → Maiusc in Italian; a menu's ⇧ too). */
export const shortcutGroupsShown = (lang: Language): { group: string; rows: [string, string][] }[] =>
  inLanguage(lang, () => shortcutGroups().map((g) => ({ group: g.group, rows: g.rows.map((r): [string, string] => [keysShown(r[0].replace(/⇧/g, "Shift+")), r[1]]) })));
