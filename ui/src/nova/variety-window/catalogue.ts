// Module q: the catalogue of the program's varieties, a PDF for each language
// (rev 2490). The build puts them beside the manuals (scripts/variety-catalogue.mjs),
// so they open in the same way: module 0's core/manual.ts.

import { useStore } from "../../store";
import { getLanguage, t, type Language } from "../core/i18n";
import { openInstalled, type ManualDeps } from "../core/manual";
import "./texts";

/** The files' names, as scripts/variety-catalogue.mjs writes them. */
export const CATALOGUE_FILES: Record<Language, string> = {
  it: "NOVAstitch-Designer-Varieta-it.pdf",
  en: "NOVAstitch-Designer-Varieties-en.pdf",
};

/** Opens the one in the program's language; when it is not there, says so. Returns whether it opened. */
export async function openCatalogue(deps?: ManualDeps): Promise<boolean> {
  const opened = await openInstalled(CATALOGUE_FILES[getLanguage()], deps);
  if (!opened) useStore.getState().toast(t("q.w.catalogue.missing"), "error");
  return opened;
}
