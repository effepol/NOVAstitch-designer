// Module k (Font Creator): closing it (Signor Poletti's test of the build, 04/12).
// - with A open, «Chiudi il Creatore di font» gives the user's design back: no guide or outline left in the canvas
// - with unsaved changes it asks first; «Annulla» leaves everything as it was; «Salva» saves, then closes
// - with a letter open, «Torna al disegno» is in the top bar (its tooltip names the letter and the font); closed, it is gone
// - going to the Sequence and back, the letter is still open (its start and end are set there, k.13)
// - k-10: «Chiudi il Creatore di font» is there in every step; closed and opened again, the same step

import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { check, done } from "../core/testkit";
import { setLanguage } from "../core/i18n";
import { canvasLayers, topBarButtons } from "../core/registry";
import { isPanelOpen, openPanel } from "../core/openPanels";
import { useStore } from "../../store";
import { install } from "./install";
import { memStore, satin, wireAppEngine } from "./fontkit";
import { emptyGlyph, newFont } from "./model";
import { answerClose, closeCell, closeFontCreator, FONT_PANEL, goTappa, openCell, session, setFontStore, startFont } from "./session";
import { FontCreatorPanel } from "./FontCreatorPanel";

(async () => {
  setLanguage("it");
  const off = install();
  await wireAppEngine();
  const store = memStore();
  setFontStore(() => store);
  const user = { ...useStore.getState().doc, name: "Il mio disegno", objects: [satin("mio", 10, 10, 30, 10, 2)] };
  useStore.getState().setDoc(user);
  const userDoc = useStore.getState().doc;
  const cellLayer = () => canvasLayers().find((l) => l.id === "k.cell")!;
  const back = () => topBarButtons().find((b) => b.id === "k.back");

  const f = newFont();
  f.info = { ...f.info, name: "Poletti Serif", font_license: "OFL" };
  f.glyphs.A = { ...emptyGlyph(), status: "doing", objects: [satin("a1", 1, 0, 5, -15, 2)] };
  startFont(f);
  openPanel(FONT_PANEL);

  // --- the button in the top bar
  check(!back(), "no letter open: no «Torna al disegno» in the top bar");
  openCell("A");
  const b = back();
  check(!!b && b.module === "k" && b.label === "k.cell.back", "a letter open: «Torna al disegno» in the top bar");
  check(!!b && /«A»/.test(b.title!) && /Poletti Serif/.test(b.title!), `its tooltip names the letter and the font (${b?.title})`);
  setLanguage("en");
  check(/letter «A»/.test(back()!.title!), "…in the language chosen");
  setLanguage("it");
  b!.run();
  check(session().editing === null && !back() && useStore.getState().doc === userDoc, "the bar's button closes the letter: the user's design back, the button gone");

  // --- going to the Sequence and back: the letter stays open
  openCell("A");
  openPanel("b.sequence");
  openPanel(FONT_PANEL);
  check(session().editing === "A" && cellLayer().visible!() && useStore.getState().doc.hoop.name !== userDoc.hoop.name, "to the Sequence and back: the letter is still open");
  check(isPanelOpen(FONT_PANEL), "the panel is still open");

  // --- «Chiudi il Creatore di font», nothing to save
  const html = renderToString(createElement(FontCreatorPanel));
  check(/Chiudi il Creatore di font/.test(html) && /data-nova-anchor="k.close"/.test(html), "the close button is at the top of the panel");
  check(!session().dirty, "(nothing changed yet)");
  closeFontCreator();
  check(session().editing === null && useStore.getState().doc === userDoc, "k.close with A open: the user's design back in the canvas");
  check(!cellLayer().visible!() && !back(), "no guide or outline left in the canvas, no button in the bar");
  check(!isPanelOpen(FONT_PANEL), "the panel is closed");

  // --- with unsaved changes: it asks first
  openPanel(FONT_PANEL);
  openCell("A");
  useStore.getState().commit((d) => ({ ...d, objects: [...d.objects, satin("a2", 2, -6, 8, -6, 1.2)] }));
  const cellDoc = useStore.getState().doc;
  closeFontCreator();
  check(session().closing && session().dirty, "unsaved changes: it asks before closing");
  check(/Salvarle prima di chiudere/.test(renderToString(createElement(FontCreatorPanel))) && /Non salvare/.test(renderToString(createElement(FontCreatorPanel))), "the question: Salva / Non salvare / Annulla");
  check(session().editing === "A" && useStore.getState().doc === cellDoc && isPanelOpen(FONT_PANEL), "while it asks nothing is closed yet");
  await answerClose("cancel");
  check(!session().closing && session().editing === "A" && useStore.getState().doc === cellDoc && session().dirty && isPanelOpen(FONT_PANEL) && cellLayer().visible!() && !!back(), "«Annulla» leaves everything as it was");

  // «Salva»: saved, then closed
  closeFontCreator();
  await answerClose("save");
  check(!session().dirty && store.files.has("FONT/Poletti Serif/font.json"), "«Salva» saves the font");
  check(session().font.glyphs.A.objects.length === 2, "…with the letter's last change");
  check(session().editing === null && useStore.getState().doc === userDoc && !cellLayer().visible!() && !back() && !isPanelOpen(FONT_PANEL), "…then closes: the user's design back, nothing left");

  // «Non salvare»: closed, the user's design back
  openPanel(FONT_PANEL);
  openCell("A");
  useStore.getState().commit((d) => ({ ...d, objects: d.objects.slice(0, 1) }));
  closeFontCreator();
  await answerClose("discard");
  check(session().editing === null && useStore.getState().doc === userDoc && !back() && !isPanelOpen(FONT_PANEL), "«Non salvare» closes all the same");

  // a save that fails (no name): the panel stays, with the reason
  startFont({ ...newFont(), glyphs: { ...newFont().glyphs, B: { ...emptyGlyph(), objects: [satin("b", 1, 0, 1, -15, 2)] } } });
  openPanel(FONT_PANEL);
  openCell("B");
  useStore.getState().commit((d) => ({ ...d, objects: [...d.objects, satin("b2", 3, 0, 3, -15, 2)] }));
  closeFontCreator();
  await answerClose("save");
  check(session().dirty && !session().closing && session().editing === "B" && isPanelOpen(FONT_PANEL) && session().message?.kind === "error", "not saved: nothing closed, the reason shown");
  closeCell();

  // k-10: the close button in every step; closing keeps the step
  const steps = ["open", "setup", "outlines", "letters", "spacing", "save"] as const;
  const everywhere = steps.every((x) => {
    goTappa(x);
    return renderToString(createElement(FontCreatorPanel)).includes('data-nova-anchor="k.close"');
  });
  check(everywhere, "k-10: «Chiudi il Creatore di font» in every step");
  startFont(f);
  goTappa("spacing");
  closeFontCreator();
  openPanel(FONT_PANEL);
  check(session().tappa === "spacing" && /data-tappa="spacing"/.test(renderToString(createElement(FontCreatorPanel))), "k-10: closed and opened again with the font open, the same step");

  off();
  done("closing the Font Creator");
})();
