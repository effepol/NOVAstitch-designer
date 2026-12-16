// NOVAstitch (module 0, contract rev 2153/2208): the auto-digitizer is out of the program (unreachable, its code
// stays); every way in that imported a raster picture for it (bar, menu, welcome page, a file opened or dropped)
// adds the picture as a reference picture to trace over, as «Add reference picture…» does.

import { t } from "../i18n/filum";
import { openFile } from "../../lib/platform";
import { addReference } from "../../lib/references";

/** The raster pictures (as Filum's import read them for the digitizer). */
export const RASTER_EXT = ["png", "jpg", "jpeg", "webp", "bmp", "gif"];

/** «Add reference picture…»: choose a picture, then it is a reference picture. */
export async function addReferencePicture(): Promise<void> {
  const f = await openFile([{ name: t("filum.menu.pictures"), extensions: RASTER_EXT }]);
  if (f) await addReference(f.name, f.bytes);
}
