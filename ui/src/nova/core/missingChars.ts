// Module w (B69, human decision-maker): the notice for the characters a font has no letter for. One notice, the program's own
// (a toast), that stops nothing and changes no stitch: on a new lettering, on a change of its text and on a change of its font.
// Written a key at a time, it is said once: again only for a character not said yet for this lettering in this font.
// The notice names every character missing then.

import { loadFont } from "../../lib/fonts";
import type { TextSpec } from "../../lib/text";
import { missingChars } from "../../lib/textLayout";
import { useStore } from "../../store";
import { t } from "./i18n";

/** What was said for each lettering in its font, since it has that font: a character taken away and written again is not said again. */
const said = new Map<string, { font: string; chars: Set<string> }>();

/** The notice's text; null: nothing is missing, or nothing new since the last one for this lettering. */
export function missingNotice(group: string, font: string, missing: readonly string[]): string | null {
  const was = said.get(group);
  const known = was?.font === font ? was.chars : new Set<string>();
  said.set(group, { font, chars: new Set([...known, ...missing]) });
  return missing.some((c) => !known.has(c)) ? t("core.text.missing_chars", { chars: missing.join(" ") }) : null;
}

/** After the lettering is laid out: the notice, when it has something to say. */
export async function warnMissing(spec: Pick<TextSpec, "group" | "font" | "content" | "variant" | "backAndForth">): Promise<void> {
  let missing: string[];
  try {
    missing = missingChars(spec, await loadFont(spec.font));
  } catch {
    return;
  }
  const text = missingNotice(spec.group, spec.font, missing);
  if (text) useStore.getState().toast(text, "info");
}

/** Forget what was said (a new design, the tests). */
export const forgetMissing = (): void => said.clear();
