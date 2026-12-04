// NOVAstitch (Signor Poletti, 04/12, 07:33): the Help menu's manual and wiki.
// The build makes the two PDF manuals from docs/wiki (scripts/wiki/pdf.mjs, tauri.conf.json
// beforeBuildCommand) and installs them as resources (bundle.resources «manuals/»), so they open
// without internet, in the computer's PDF reader (opener plugin, openPath; capability
// opener:allow-open-path on $RESOURCE/manuals/*). The wiki opens in the GitHub Wiki.

import { getLanguage, type Language } from "./i18n";
import { isTauri, openExternal } from "../../lib/platform";

/** The manuals' file names, as scripts/wiki/pdf.mjs writes them. */
export const MANUAL_FILES: Record<Language, string> = {
  it: "NOVAstitch-Designer-Manuale-it.pdf",
  en: "NOVAstitch-Designer-Manual-en.pdf",
};

/** The home page of the GitHub Wiki (a copy of docs/wiki), in the language (release 0.5, Signor Poletti, 04/12). */
export const wikiUrl = (lang: Language = getLanguage()): string => `https://github.com/effepol/novastitch-designer/wiki/00-home.${lang}`;

/** What the manual needs from Tauri (replaced in the tests). */
export interface ManualDeps {
  /** The installed resource's path, or null outside the app. */
  resource(rel: string): Promise<string | null>;
  openPath(path: string): Promise<void>;
  openUrl(url: string): Promise<void>;
}

const tauriDeps: ManualDeps = {
  async resource(rel) {
    if (!isTauri) return null;
    try {
      const { resolveResource } = await import("@tauri-apps/api/path");
      return await resolveResource(rel);
    } catch {
      return null;
    }
  },
  async openPath(path) {
    const { openPath } = await import("@tauri-apps/plugin-opener");
    await openPath(path);
  },
  openUrl: openExternal,
};

/** «Manual (PDF)»: the manual in the program's language, in the PDF reader; without it (a dev build) the wiki. */
export async function openManual(deps: ManualDeps = tauriDeps): Promise<"pdf" | "wiki"> {
  const lang = getLanguage();
  const path = await deps.resource(`manuals/${MANUAL_FILES[lang]}`);
  if (path) {
    try {
      await deps.openPath(path);
      return "pdf";
    } catch {
      // not installed (a dev build) or no PDF reader: the wiki instead
    }
  }
  await deps.openUrl(wikiUrl(lang));
  return "wiki";
}

/** «NOVAstitch Wiki»: the wiki on GitHub, in the program's language. */
export async function openWiki(deps: ManualDeps = tauriDeps): Promise<void> {
  await deps.openUrl(wikiUrl());
}
