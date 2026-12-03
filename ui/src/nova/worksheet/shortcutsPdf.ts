// The keyboard shortcuts as a PDF (module l, Architect 02/12): the pages of
// shortcutsLayout.ts (English, then Italian; 2 to 4 pages) drawn like the work sheet.

import { t } from "../i18n/filum";
import { pagesPdf } from "./pdf";
import { inLanguage } from "./shortcuts";
import { layoutShortcuts } from "./shortcutsLayout";

export async function shortcutsPdf(): Promise<Uint8Array> {
  const title = `NOVAstitch Designer — ${inLanguage("en", () => t("filum.finestre.keyboard_shortcuts"))}`;
  return pagesPdf(layoutShortcuts().pages, title);
}
