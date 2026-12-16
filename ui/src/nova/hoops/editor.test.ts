// Test i3.2 (interface of 0.3, 02/12), module a's half: the «Hoops» tab of the
// left panel is gone; the user's hoop (name, width, height, shape, flat or cap)
// is edited in a window registered with registerHoopEditor (module 0).
// newHoop() opens it empty, editHoop(id) filled in, with Delete. Saving adds or
// updates the hoop, which shows in the hoop picker; a new hoop becomes the
// design's. No «Use» any more: hoops are chosen from the picker.

import { check, done } from "../core/testkit";
import { existsSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { useStore } from "../../store";
import { setLanguage } from "../core/i18n";
import { hoopGroups } from "../core/hoopChoice";
import { hoopEditor, panels } from "../core/registry";
import type { PrefsStore } from "../core/prefs";
import { installHoopsApp } from "./install";
import { HoopDialog, deleteHoop, draftFor, saveDraft, type EditorRequest } from "./HoopDialog";
// the folder is removed when the test ends, passed or failed (temp-dir.mjs; before, one left at every run)
import { tempDir } from "../../../scripts/temp-dir.mjs";

const dir = tempDir("nova-i32-");
const disk: PrefsStore = {
  read: async (n) => (existsSync(path.join(dir, n)) ? readFileSync(path.join(dir, n), "utf8") : null),
  write: async (n, t) => writeFileSync(path.join(dir, n), t),
  rename: async (a, b) => renameSync(path.join(dir, a), path.join(dir, b)),
  remove: async (n) => rmSync(path.join(dir, n), { force: true }),
};
const state = () => useStore.getState();
const html = (req: EditorRequest) => renderToStaticMarkup(createElement(HoopDialog, { ...req, onClose: () => {} }));

(async () => {
  setLanguage("it");
  const shown: EditorRequest[] = [];
  const { hoops, uninstall } = await installHoopsApp(disk, { show: (r) => shown.push(r) });

  // the tab is gone, the editor is module a's
  check(!panels().some((p) => p.id === "a.hoops" || p.module === "a"), "i3.2 no «Hoops» tab in the left panel (no panel of module a)");
  check(hoopEditor()?.module === "a", "i3.2 module a registers the hoop editor");

  // «New hoop»: the window, empty
  hoopEditor()!.newHoop();
  check(shown.length === 1 && shown[0].id === null, "i3.2 newHoop() opens the window for a new hoop");
  const empty = html(shown[0]);
  check(/data-nova="a"/.test(empty), "the window is marked data-nova=\"a\" (rule i.3)");
  check(empty.includes("Nuovo telaio") && /value=""/.test(empty), "…titled «Nuovo telaio», the name empty");
  for (const label of ["Nome", "Larghezza", "Altezza", "Forma", "Tipo", "Piano", "Per cappelli", "Rettangolare", "Ovale"]) check(empty.includes(label), `…with ${label}`);
  check(!empty.includes("Elimina"), "…without Delete (nothing to delete yet)");
  check(!/>Usa</.test(empty), "no «Use» button: hoops are chosen from the picker");

  // saving a new hoop: in the list, in the picker, and the design's hoop (one undo step)
  const past = state().past.length;
  const id = await saveDraft(hoops, { ...draftFor(hoops, null), name: "Mio 15×25", width: 150, height: 250, shape: "rect", kind: "cap" });
  check(hoops.get(id)?.name === "Mio 15×25", "i3.2 saving adds the hoop to the list (user-hoops.json)");
  check(hoopGroups().some((g) => g.module === "a" && g.list().some((h) => h.id === id)), "i3.2 the new hoop is in the hoop picker");
  check(JSON.stringify(state().doc.hoop) === JSON.stringify({ name: "Mio 15×25", width: 150, height: 250 }) && state().doc.nova?.hoopRef?.id === id && state().doc.nova?.hoopKind === "cap", "i3.2 a new hoop becomes the design's (doc.hoop, hoopRef, hoopKind cap)");
  check(state().past.length === past + 1, "…as one undo step");

  // «Edit hoop»: the window filled in, with Delete
  hoopEditor()!.editHoop(id);
  check(shown.length === 2 && shown[1].id === id, "i3.2 editHoop(id) opens the window for that hoop");
  const filled = html(shown[1]);
  check(filled.includes("Modifica telaio") && filled.includes('value="Mio 15×25"') && filled.includes('value="150"') && filled.includes('value="250"'), "…titled «Modifica telaio», filled in");
  check(/<option value="cap" selected="">/.test(filled), "…the kind as saved (cap)");
  check(filled.includes("Elimina"), "i3.2 …with Delete");
  const draft = draftFor(hoops, id);
  check(draft.id === id && draft.name === "Mio 15×25" && draft.kind === "cap", "the form starts from the saved hoop");

  // saving an edited hoop updates the list; the open design keeps its sizes (a.11)
  const open = state().doc;
  const same = await saveDraft(hoops, { ...draft, name: "Mio grande", width: 200 });
  check(same === id && hoops.get(id)?.name === "Mio grande" && hoops.get(id)?.width === 200, "i3.2 saving an edited hoop updates it");
  check(state().doc === open, "a.11 editing a hoop does not change the open design");

  // an impossible hoop is not saved
  let refused = false;
  try {
    await saveDraft(hoops, { ...draftFor(hoops, null), name: "", width: 0 });
  } catch {
    refused = true;
  }
  check(refused && hoops.list().length === 1, "a hoop without a name or with a size of 0 is refused");

  // Delete asks first; the design does not change (a.11)
  check(!(await deleteHoop(hoops, id, () => false)) && !!hoops.get(id), "Delete without a yes keeps the hoop");
  check((await deleteHoop(hoops, id, () => true)) && !hoops.get(id) && state().doc === open, "i3.2 Delete removes it from the list; the design does not change");
  check(!hoopGroups().some((g) => g.list().some((h) => h.id === id)), "…and from the picker");

  // a hoop that is no longer in the list: nothing to edit
  const n = shown.length;
  hoopEditor()!.editHoop("gone");
  check(shown.length === n, "editHoop of a hoop no longer in the list opens nothing");

  // lesson anchors: the window's, all declared (a.hoops.panel stays: lessons point at it)
  const anchors = JSON.parse(readFileSync(path.resolve(process.cwd(), "src", "nova", "hoops", "anchors.json"), "utf8"));
  const src = readFileSync(path.resolve(process.cwd(), "src", "nova", "hoops", "HoopDialog.tsx"), "utf8");
  const used = [...src.matchAll(/data-nova-anchor="([^"]+)"/g)].map((m) => m[1]);
  check("a.hoops.panel" in anchors && used.includes("a.hoops.panel"), "the anchor a.hoops.panel stays (on the window)");
  check(used.every((a) => a in anchors) && Object.keys(anchors).every((a) => used.includes(a)), `every anchor of the window is in anchors.json and back (${used.join(", ")})`);
  check(!existsSync(path.resolve(process.cwd(), "src", "nova", "hoops", "HoopsPanel.tsx")), "the old panel is gone");

  uninstall();
  check(hoopEditor() === null, "uninstalling removes the hoop editor");
  setLanguage("en");
  done("module a, hoop window (i3.2)");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
