// Comando «importa SVG» per l'Assistito (rev 2357): m.file.importSvg. It opens the program's file window with the
// SVG filter only (the person picks or cancels: no path argument, the model never gives a file), imports as
// File ▸ Import does (lib/actions.ts readSvgImport and mergeImported: tracciatiOf, the same code), as one Undo step,
// and gives the new objects' ids, or «cancelled». Cancelled from the Assistant or the bridge (a source): a
// CommandError "cancelled"; from the menu (no source): nothing changes, no error (contract rev 2038).

import { CommandError, registerCommand } from "../core/commands";
import { mergeImported, pickFileForImport, readSvgImport } from "../../lib/actions";
import type { StitchDocument } from "../../types";
import { t } from "../core/i18n";
import "./texts";

type Picker = typeof pickFileForImport;
let picker: Picker = pickFileForImport;
/** The window that picks the file (tests give a fake one); returns the function that puts the program's back. */
export function setSvgPicker(p: Picker): () => void {
  picker = p;
  return () => void (picker = pickFileForImport);
}

export type ImportSvgResult = string[] | "cancelled";

export function registerImportSvgCommand(): () => void {
  return registerCommand<Record<string, never>, ImportSvgResult>({
    id: "m.file.importSvg",
    label: { it: "Importa SVG", en: "Import SVG" },
    async prepare(_doc, _params, ctx) {
      const f = await picker([{ name: t("m.importSvg.filter"), extensions: ["svg"] }]);
      if (!f) {
        if (ctx) throw new CommandError("cancelled", t("m.importSvg.cancelled"));
        return null;
      }
      return (await readSvgImport(f.name, f.bytes)).doc;
    },
    apply: (doc, _params, prepared) => (prepared ? mergeImported(doc, prepared as StitchDocument).doc : doc),
    result: (before, after, prepared) => {
      if (!prepared) return "cancelled";
      const had = new Set(before.objects.map((o) => o.id));
      return after.objects.filter((o) => !had.has(o.id)).map((o) => o.id);
    },
  });
}
