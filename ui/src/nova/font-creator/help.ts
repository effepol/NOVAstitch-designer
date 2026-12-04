// Module k (Font Creator), k-10: the «?» of each step opens the manual. Module W
// writes the Font Creator's chapter with an anchor per step (font-creator,
// tappa-imposta, tappa-contorni, tappa-lettere, tappa-spazio, tappa-salva);
// until it is there, every «?» opens the nearest page of the wiki, 7.1 «Testo»
// (the Lettering), in the program's language (Architect, 04/12).

import { getLanguage, type Language } from "../core/i18n";
import { openExternal } from "../../lib/platform";
import type { Tappa } from "./steps";

/** The anchor of each step in module W's chapter, when it is there. */
export const HELP_ANCHORS: Record<Tappa, string> = {
  open: "font-creator",
  setup: "tappa-imposta",
  outlines: "tappa-contorni",
  letters: "tappa-lettere",
  spacing: "tappa-spazio",
  save: "tappa-salva",
};

/** The page the «?» of a step opens (for now the same for every step: the chapter is not written yet). */
export function helpUrl(_tappa: Tappa, lang: Language = getLanguage()): string {
  void _tappa;
  return `https://github.com/effepol/novastitch-designer/wiki/07-01-text.${lang}`;
}

/** The «?» of a step. */
export const openHelp = (tappa: Tappa, open: (url: string) => Promise<void> = openExternal): Promise<void> => open(helpUrl(tappa));
