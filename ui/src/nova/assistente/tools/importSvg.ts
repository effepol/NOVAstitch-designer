// Module p, rev 2357 (point 4 of rev 2356): import_svg, module m's named command m.file.importSvg (#503). The user
// picks the file in the program's window, with the SVG filter only: the model gives no path and looks for no file.
// The import is File ▸ Importa's (tracciatiOf, #490): the elements not already digitized come in as tracciati,
// stitch "none", with the stitch the import would have given (suggested). One Undo step.
//   1. without user_confirmed: true → refused (the model asks the user in the chat first);
//   2. the window closed without a file: not a refusal, an answer (imported false); the model does not try again;
//   3. the answer: the new objects (id, name, stitch, suggested, box, inside_hoop), the design's inside_hoop and
//      a message: read the tracciati, propose the stitches (set_stitch) and ask the user before changing them.

import { useStore } from "../../../store";
import type { DesignObject } from "../../../types";
import { CommandError, getCommand, runCommandAsync } from "../../core/commands";
import { t } from "../../core/i18n";
import { SUGGESTED } from "../../satin-tools/svgTracciati";
import { requestSource } from "../bridge";
import { boxOf, insideHoop, offHoop, styleOf } from "./design";
import "../texts";

type Args = Record<string, unknown>;

const refuse = (code: string, key: string, field?: string): never => {
  throw new CommandError(code, t(key), field);
};

const state = () => {
  const s = useStore.getState();
  return { can_undo: s.past.length > 0, can_redo: s.future.length > 0 };
};

/** The stitch the import would have given a tracciato (stitch "none"): its type and style card; null otherwise. */
export function suggestedOf(o: DesignObject): { stitch: string; style: string | null } | null {
  const s = o[SUGGESTED];
  if (o.stitch.type !== "none" || !s) return null;
  return { stitch: s.type, style: styleOf({ ...o, stitch: s }) };
}

export async function importSvg(a: Args): Promise<Record<string, unknown>> {
  if (a.user_confirmed !== true) refuse("needs_confirmation", "p.tool.import_ask_user", "user_confirmed");
  if (!getCommand("m.file.importSvg")) refuse("not_available", "p.tool.import_not_available");
  let ids: string[] | "cancelled" | undefined;
  try {
    ids = await runCommandAsync<Record<string, never>, string[] | "cancelled">("m.file.importSvg", {}, { source: requestSource() });
  } catch (e) {
    // the user closed the window without a file: an answer, not a refusal
    if (e instanceof CommandError && e.code === "cancelled") return { imported: false, message: t("p.tool.import_cancelled"), ...state() };
    throw e;
  }
  if (!Array.isArray(ids)) return { imported: false, message: t("p.tool.import_cancelled"), ...state() };
  const d = useStore.getState().doc;
  const made = d.objects.filter((o) => ids!.includes(o.id));
  const tracciati = made.filter((o) => o.stitch.type === "none").length;
  const inside = offHoop(d).length === 0;
  const message = [
    t(tracciati ? "p.tool.import_done" : "p.tool.import_done_digitized", { n: made.length, tracciati }),
    inside ? "" : t("p.tool.import_off_hoop"),
  ].filter(Boolean).join(" ");
  return {
    imported: true,
    objects: made.map((o) => ({
      id: o.id,
      name: o.name,
      stitch: o.stitch.type,
      ...(suggestedOf(o) ? { suggested: suggestedOf(o) } : {}),
      box: boxOf(o),
      inside_hoop: insideHoop(o, d.hoop),
    })),
    inside_hoop: inside,
    message,
    ...state(),
  };
}
