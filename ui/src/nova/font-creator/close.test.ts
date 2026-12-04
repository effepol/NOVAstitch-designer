// Module k (Font Creator): the mode and «Esci» (k-11, interface 3B approved 04/12; the closing
// asked after the first build, 04/12, PR #208).
// - Tools › Font Creator enters the mode: the user's design put aside, untouched; the red bar shown
//   (module 0's showModeBar) with the font's name, the five steps (a click opens one) and «Esci»
// - «Esci»: the open letter back into the font, the user's design back, guides and outline gone, the bar
//   gone; with unsaved changes it asks first (Salva / Non salvare / Annulla), «Annulla» leaves all as it was
// - «Chiudi il Creatore di font» and «Torna al disegno» in the top bar (PR #208) are gone
// - another panel or tool does not leave the mode; the Sequence opens with the letter still open (k.13)
// - left with «Esci», the window is as before entering: no bar, the same design, the same top bar

import { createElement } from "react";
import { renderToStaticMarkup, renderToString } from "react-dom/server";
import { check, done } from "../core/testkit";
import { setLanguage, t } from "../core/i18n";
import itTexts from "./it.json";
import enTexts from "./en.json";
import { activeModeBar, canvasLayers, menuItems, topBarButtons } from "../core/registry";
import { ModeBarSlot } from "../core/ModeBar";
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
  const bar = () => renderToStaticMarkup(createElement(ModeBarSlot));
  const topBefore = topBarButtons().map((b) => b.id).join();
  const enter = () => menuItems().find((m) => m.id === "k.open")!.run();

  // --- before entering: Filum's window
  check(!activeModeBar() && bar() === "", "before entering: no red bar");

  // --- Tools › Font Creator: the mode
  enter();
  check(session().mode && isPanelOpen(FONT_PANEL) && !!activeModeBar(), "Tools › Font Creator: into the mode, the panel open, the red bar shown");
  check(useStore.getState().doc !== userDoc && useStore.getState().doc.objects.length === 0, "the user's design put aside: the canvas is empty");
  let b = bar();
  check(/data-nova="k"/.test(b) && /data-nova-anchor="k.mode"/.test(b) && /Creatore di font/.test(b) && /data-nova-anchor="k.exit"/.test(b) && !/data-nova-anchor="k.tappe"/.test(b), "without a font open: the bar names the Font Creator and has «Esci», no steps yet");

  const f = newFont();
  f.info = { ...f.info, name: "Poletti Serif", font_license: "OFL" };
  f.glyphs.A = { ...emptyGlyph(), status: "doing", objects: [satin("a1", 1, 0, 5, -15, 2)] };
  startFont(f);
  b = bar();
  check(/Poletti Serif/.test(b) && ["setup", "outlines", "letters", "spacing", "save"].every((x) => b.includes(`data-tappa="${x}"`)), "a font open: its name and the five steps in the bar");
  check(["1 Imposta", "2 Contorni", "3 Lettere", "4 Spazio e prova", "5 Controlla e salva"].every((x) => b.includes(x)), "…1 Imposta, 2 Contorni, 3 Lettere, 4 Spazio e prova, 5 Controlla e salva");
  goTappa("spacing");
  check(/aria-selected="true"[^>]*data-tappa="spacing"/.test(bar()) && session().tappa === "spacing", "a click on a step in the bar opens it");

  // --- what is gone (PR #208)
  openCell("A");
  check(!topBarButtons().some((x) => x.id === "k.back") && topBarButtons().map((x) => x.id).join() === topBefore, "a letter open: no «Torna al disegno» in the top bar any more");
  const panel = renderToString(createElement(FontCreatorPanel));
  check(!/data-nova-anchor="k.close"/.test(panel) && !/Chiudi il Creatore di font/.test(panel), "no «Chiudi il Creatore di font» in the panel: «Esci» is in the red bar");

  // --- another panel or tool does not leave; the Sequence keeps the letter open
  openPanel("b.sequence");
  useStore.getState().set({ tool: "pen" } as never);
  useStore.getState().set({ tool: "select" } as never);
  openPanel(FONT_PANEL);
  check(session().mode && !!activeModeBar() && session().editing === "A" && cellLayer().visible!(), "another panel, another tool, the Sequence: still in the mode, the letter still open");
  closeCell();
  check(session().mode && useStore.getState().doc !== userDoc && useStore.getState().doc.objects.length === 0, "a letter closed in the mode: the canvas empty, the user's design still aside");

  // --- «Esci», nothing to save
  goTappa("letters");
  openCell("A");
  check(!session().dirty, "(nothing changed yet)");
  closeFontCreator();
  check(session().editing === null && useStore.getState().doc === userDoc, "«Esci» with A open: the user's design back in the canvas");
  check(!cellLayer().visible!() && !activeModeBar() && bar() === "", "no guide or outline left in the canvas, the red bar gone");
  check(!session().mode && !isPanelOpen(FONT_PANEL), "out of the mode, the panel closed");
  check(topBarButtons().map((x) => x.id).join() === topBefore, "the window as before entering: the same top bar");

  // --- with unsaved changes: it asks first
  enter();
  check(session().tappa === "letters", "entering again with the font open: the step one was at");
  openCell("A");
  useStore.getState().commit((d) => ({ ...d, objects: [...d.objects, satin("a2", 2, -6, 8, -6, 1.2)] }));
  const cellDoc = useStore.getState().doc;
  closeFontCreator();
  b = bar();
  check(session().closing && session().dirty && /Salvarle prima di chiudere/.test(b) && /Non salvare/.test(b) && /Annulla/.test(b), "unsaved changes: the bar asks first, Salva / Non salvare / Annulla");
  check(session().editing === "A" && useStore.getState().doc === cellDoc && session().mode, "while it asks nothing is closed yet");
  await answerClose("cancel");
  check(!session().closing && session().editing === "A" && useStore.getState().doc === cellDoc && session().dirty && session().mode && !!activeModeBar() && cellLayer().visible!(), "«Annulla» leaves everything as it was");

  // «Salva»: saved, then out
  closeFontCreator();
  await answerClose("save");
  check(!session().dirty && store.files.has("FONT/Poletti Serif/font.json"), "«Salva» saves the font");
  check(session().font.glyphs.A.objects.length === 2, "…with the letter's last change");
  check(session().editing === null && useStore.getState().doc === userDoc && !cellLayer().visible!() && !activeModeBar() && !isPanelOpen(FONT_PANEL), "…then out: the user's design back, nothing left");

  // «Non salvare»: out all the same
  enter();
  openCell("A");
  useStore.getState().commit((d) => ({ ...d, objects: d.objects.slice(0, 1) }));
  closeFontCreator();
  await answerClose("discard");
  check(session().editing === null && useStore.getState().doc === userDoc && !activeModeBar() && !isPanelOpen(FONT_PANEL), "«Non salvare»: out all the same");

  // a save that fails (no name): nothing closed, the reason shown
  enter();
  startFont({ ...newFont(), glyphs: { ...newFont().glyphs, B: { ...emptyGlyph(), objects: [satin("b", 1, 0, 1, -15, 2)] } } });
  openCell("B");
  useStore.getState().commit((d) => ({ ...d, objects: [...d.objects, satin("b2", 3, 0, 3, -15, 2)] }));
  closeFontCreator();
  await answerClose("save");
  check(session().dirty && !session().closing && session().editing === "B" && session().mode && !!activeModeBar() && session().message?.kind === "error", "not saved: nothing closed, the reason shown");
  closeFontCreator();
  await answerClose("discard");
  check(useStore.getState().doc === userDoc && !activeModeBar(), "…and out with «Non salvare»");

  // --- in English; Filum's English unchanged
  setLanguage("en");
  const filum = ["filum.menu.save", "filum.menu.save_as", "filum.digitalizza.save"].map((k) => t(k)).join("|");
  const ours = Object.keys({ ...itTexts, ...enTexts });
  check(ours.length > 0 && ours.every((k) => k.startsWith("k.")), "the module's texts are all «k.…»: none of Filum's is replaced");
  enter();
  startFont(f);
  b = bar();
  check(/Exit/.test(b) && /1 Set up/.test(b) && /5 Check and save/.test(b), "the red bar in English");
  check(["filum.menu.save", "filum.menu.save_as", "filum.digitalizza.save"].map((k) => t(k)).join("|") === filum && /^Save\|Save as…/.test(filum), `…and Filum's English the same in the mode (${filum})`);
  closeFontCreator();
  setLanguage("it");

  off();
  done("the Font Creator's mode and «Esci» (k-11)");
})();
