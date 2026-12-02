// «New hoop» and «Edit hoop» in the right panel's «Hoop» section (module 0;
// Signor Poletti, 02/12, test i3.2): through the hoop editor a module
// registers (module a, registerHoopEditor). «Edit hoop» only when the chosen
// hoop is the user's (nova.hoopRef). Nothing without an editor.

import { useStore } from "../../store";
import { hoopEditor, useRegistry } from "./registry";
import { t } from "./i18n";

export function HoopEditorButtons() {
  useRegistry();
  const ref = useStore((s) => s.doc.nova?.hoopRef);
  const editor = hoopEditor();
  if (!editor) return null;
  return (
    <div className="row" data-nova="core" style={{ gap: "var(--sp-1)" }}>
      <button className="btn sm" onClick={() => editor.newHoop()}>
        {t("core.hoop.new")}
      </button>
      {ref && (
        <button className="btn sm" onClick={() => editor.editHoop(ref.id)}>
          {t("core.hoop.edit")}
        </button>
      )}
    </div>
  );
}
