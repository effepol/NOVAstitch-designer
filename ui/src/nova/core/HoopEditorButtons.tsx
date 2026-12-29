// «New hoop» and «Edit hoop» in the right panel's «Hoop» section (module 0;
// the human decision-maker, 02/12, test i3.2): through the hoop editor a module
// registers (module a, registerHoopEditor). «Edit hoop» only when the chosen
// hoop is the user's (nova.hoopRef) and still in the list (03/12: hoopRefListed, as the hoop picker).
// Nothing without an editor.

import { useStore } from "../../store";
import { hoopEditor, useRegistry } from "./registry";
import { hoopRefListed, useHoopGroups } from "./hoopChoice";
import { t } from "./i18n";

export function HoopEditorButtons() {
  useRegistry();
  useHoopGroups();
  const ref = useStore((s) => s.doc.nova?.hoopRef);
  const editor = hoopEditor();
  if (!editor) return null;
  return (
    <div className="row" data-nova="core" style={{ gap: "var(--sp-1)" }}>
      <button className="btn sm" onClick={() => editor.newHoop()}>
        {t("core.hoop.new")}
      </button>
      {ref && hoopRefListed(ref) && (
        <button className="btn sm" onClick={() => editor.editHoop(ref.id)}>
          {t("core.hoop.edit")}
        </button>
      )}
    </div>
  );
}
