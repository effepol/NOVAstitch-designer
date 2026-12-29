// NOVAstitch (the human decision-maker, 04/12, Font Creator 3B): Ctrl S, Ctrl Shift S, File › Save, File › Save as
// and the title bar's save button go to the module that took them (takeSaveKey) while its mode is on;
// otherwise they save the design, as in Filum.

import { saveDocument } from "../../lib/actions";
import { saveKeyTaker } from "./registry";

/** `fallback` is Filum's save of the design (replaced in the tests). */
export function saveKey(saveAs = false, fallback: (saveAs: boolean) => Promise<unknown> = saveDocument): Promise<unknown> {
  const taker = saveKeyTaker();
  if (!taker) return fallback(saveAs);
  try {
    return Promise.resolve(taker.save(saveAs));
  } catch (e) {
    return Promise.reject(e);
  }
}
