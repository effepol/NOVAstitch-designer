// Module k (Font Creator), k-10: the «?» of each step opens the manual, in the
// program's language: module W's chapter 7.3 «Il Creatore di font»
// (docs/wiki/07-03-font-creator.<lang>.md), at the step's anchor (font-creator,
// tappa-imposta, tappa-contorni, tappa-lettere, tappa-spazio, tappa-salva).
// The chapter reaches GitHub's Wiki when the branch enters main (#223's copy):
// until then the link opens a page that is not there yet (the human decision-maker, 04/12).

import { getLanguage, type Language } from "../core/i18n";
import { openExternal } from "../../lib/platform";
import type { Tappa } from "./steps";

/** The anchor of each step in module W's chapter (its <a id>, the same in both languages). */
export const HELP_ANCHORS: Record<Tappa, string> = {
  open: "font-creator",
  setup: "tappa-imposta",
  outlines: "tappa-contorni",
  letters: "tappa-lettere",
  spacing: "tappa-spazio",
  save: "tappa-salva",
};

/** The wiki page of the Font Creator's chapter, without the language. */
export const HELP_PAGE = "07-03-font-creator";

/** The page the «?» of a step opens: the chapter in the program's language, at the step's section. */
export function helpUrl(tappa: Tappa, lang: Language = getLanguage()): string {
  return `https://github.com/effepol/novastitch-designer/wiki/${HELP_PAGE}.${lang}#${HELP_ANCHORS[tappa]}`;
}

/** The «?» of a step. */
export const openHelp = (tappa: Tappa, open: (url: string) => Promise<void> = openExternal): Promise<void> => open(helpUrl(tappa));
