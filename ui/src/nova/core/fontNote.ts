// NOVAstitch (module q, data, Architect, B139): the line under a lettering's settings that says what its font is. A font file
// (.nsd) or one of the Font Creator's folder is not an Ink/Stitch font, and its letters may be of any stitch.

import { sourceOf } from "./fontSources";
import { t } from "./i18n";

/** Null: an Ink/Stitch font, bundled or imported. */
export const fontNote = (key: string): string | null => (sourceOf(key) ? t("core.fontnote.file") : null);
