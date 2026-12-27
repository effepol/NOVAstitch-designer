// NOVAstitch (module q, data, Architect, B139): the line under a lettering's settings that says what its font is. A font file
// (.nsd) or one of the Font Creator's folder is not an Ink/Stitch font, and its letters may be of any stitch.

import { t as filum } from "../i18n/filum";
import { sourceOf } from "./fontSources";
import { t } from "./i18n";

export const fontNote = (key: string): string =>
  sourceOf(key) ? t("core.fontnote.file") : filum("filum.pannelli.pre_digitized_ink_stitch_embroidery");
