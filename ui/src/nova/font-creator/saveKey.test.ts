// Module k (Font Creator), k-14: Ctrl S in the mode (interface 3B, approved 04/12; module 0's takeSaveKey).
// - in the mode Ctrl S (and File › Save, the save button) saves the font, never the design set aside
// - «Salva con nome» (Ctrl Shift S) as «Salva»: the font with its own name, no new name asked (the human decision-maker, 04/12)
// - after «Esci» Ctrl S saves the design again; the window as before entering: no bar, no strips

import { check, done } from "../core/testkit";
import { setLanguage, t } from "../core/i18n";
import { activeModeBar, canvasStrip, menuItems, saveKeyTaker } from "../core/registry";
import { saveKey } from "../core/saveKey";
import { useStore } from "../../store";
import { install } from "./install";
import { memStore, satin, wireAppEngine } from "./fontkit";
import { emptyGlyph, newFont } from "./model";
import { answerClose, closeFontCreator, goTappa, openCell, session, setFontStore, startFont } from "./session";

(async () => {
  setLanguage("it");
  const off = install();
  await wireAppEngine();
  const store = memStore();
  setFontStore(() => store);
  const user = { ...useStore.getState().doc, name: "Il mio disegno", objects: [satin("mio", 10, 10, 30, 10, 2)] };
  useStore.getState().setDoc(user);
  const userDoc = useStore.getState().doc;
  const userSaved = useStore.getState().saved;
  // Filum's save of the design, counted
  const designSaves: boolean[] = [];
  const filum = async (saveAs: boolean) => void designSaves.push(saveAs);
  const enter = () => menuItems().find((m) => m.id === "k.open")!.run();

  // --- before entering: Filum's
  await saveKey(false, filum);
  check(designSaves.length === 1 && !saveKeyTaker(), "before entering: Ctrl S saves the design");

  // --- in the mode: the font
  enter();
  check(saveKeyTaker()?.module === "k", "in the mode the Font Creator takes Ctrl S");
  const f = newFont();
  f.info = { ...f.info, name: "Salva Uno", font_license: "OFL" };
  f.glyphs.A = { ...emptyGlyph(), status: "doing", objects: [satin("a1", 1, 0, 5, -15, 2)] };
  startFont(f);
  goTappa("letters");
  openCell("A");
  useStore.getState().commit((d) => ({ ...d, objects: [...d.objects, satin("a2", 2, -6, 8, -6, 1.2)] }));
  check(useStore.getState().doc.objects.length === 2 && !store.files.has("FONT/Salva Uno/font.json"), "(a change to the letter in the canvas, the font not saved yet)");
  await saveKey(false, filum);
  check(designSaves.length === 1, "in the mode Ctrl S does not save the design set aside");
  check(!session().dirty && store.files.has("FONT/Salva Uno/font.json") && session().font.glyphs.A.objects.length === 2, "…it saves the font, with the open letter's last change");
  check(session().editing === "A" && session().mode && !!activeModeBar(), "…and one stays where one was: the letter open, in the mode");
  check(useStore.getState().saved && userDoc !== useStore.getState().doc, "…the context bar says «Salvato» for the letter");

  // «Salva con nome»: as «Salva», no name asked
  useStore.getState().commit((d) => ({ ...d, objects: d.objects.slice(0, 1) }));
  const before = [...store.files.keys()].filter((p) => p.startsWith("FONT/")).map((p) => p.split("/")[1]);
  await saveKey(true, filum);
  const after = [...store.files.keys()].filter((p) => p.startsWith("FONT/")).map((p) => p.split("/")[1]);
  check(designSaves.length === 1 && !session().dirty && session().dir === "FONT/Salva Uno", "Ctrl Shift S (Salva con nome) saves the font with its own name");
  check(new Set(after).size === new Set(before).size && session().font.glyphs.A.objects.length === 1, "…no other folder, no new name asked");

  // a font with no name: not saved, the reason shown; the design still not saved
  startFont({ ...newFont(), glyphs: { ...newFont().glyphs, B: { ...emptyGlyph(), objects: [satin("b", 1, 0, 1, -15, 2)] } } });
  goTappa("letters");
  openCell("B");
  useStore.getState().commit((d) => ({ ...d, objects: [...d.objects, satin("b2", 3, 0, 3, -15, 2)] }));
  await saveKey(false, filum);
  check(session().dirty && session().message?.kind === "error" && designSaves.length === 1, "a font without a name: Ctrl S says why, the design is not saved instead");

  // --- after «Esci»: the design again, the window as before
  closeFontCreator();
  if (session().closing) await answerClose("discard");
  check(!saveKeyTaker() && !activeModeBar() && !canvasStrip("top") && !canvasStrip("bottom"), "after «Esci»: no bar, no strips, Ctrl S given back");
  check(useStore.getState().doc === userDoc && useStore.getState().saved === userSaved, "…the user's design back, saved or not as it was");
  await saveKey(false, filum);
  await saveKey(true, filum);
  check(designSaves.join() === "false,false,true", "…and Ctrl S, Ctrl Shift S save the design again");

  // --- Filum's English unchanged
  setLanguage("en");
  check(t("filum.menu.save") === "Save" && t("filum.menu.save_as") === "Save as…", "Filum's English the same (Save, Save as…)");
  setLanguage("it");

  off();
  done("Ctrl S in the Font Creator's mode (k-14)");
})();
