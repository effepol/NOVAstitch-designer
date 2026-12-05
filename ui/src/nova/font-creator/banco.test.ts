// Module k (Font Creator), k-12: the cassa and the test line of step 3 (interface 3B, approved 04/12).
// - in the mode at step 3, above the canvas the cassa (module 0's showCanvasStrip, top), below it the
//   test line (bottom); at the other steps and after «Esci» neither: the window as before entering
// - the cassa: one group at a time, its tab with how many are done; green done, yellow in progress,
//   white to do; orange border on a warning, red on the open letter; a mark on the seven master letters
//   (A H M G o a p) until they are done; a click opens the letter
// - the test line: one's own text, «AVATAR HOHO noon» to start with, drawn from the font's shapes,
//   redrawn as one digitizes; the letters not done grey

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { check, done } from "../core/testkit";
import { setLanguage, t } from "../core/i18n";
import { activeModeBar, canvasStrip, menuItems } from "../core/registry";
import { CanvasStrip, ModeBarSlot, useCanvasStrips } from "../core/ModeBar";
import { useStore } from "../../store";
import { install } from "./install";
import { memStore, satin, wireAppEngine } from "./fontkit";
import { emptyGlyph, newFont, type FontProject } from "./model";
import { MASTER_LETTERS } from "./charset";
import { CASSA_GROUPS, pickLetter, provaLine } from "./Banco";
import { FontCreatorPanel } from "./FontCreatorPanel";
import { CASSA_HEIGHT, closeFontCreator, goTappa, PROVA_HEIGHT, PROVA_SAMPLE, session, setCassa, setFontStore, setProva, setStatus, startFont } from "./session";

const top = () => renderToStaticMarkup(createElement(CanvasStrip, { side: "top" }));
const bottom = () => renderToStaticMarkup(createElement(CanvasStrip, { side: "bottom" }));
const rows = () => {
  let r: string | null = "?";
  renderToStaticMarkup(
    createElement(() => {
      r = useCanvasStrips();
      return null;
    }),
  );
  return r;
};
/** A letter's button in the cassa. */
const cell = (m: string, ch: string) => new RegExp(`<button[^>]*data-ch="${ch.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"[^>]*>`).exec(m)?.[0] ?? "";
const glyph = (f: FontProject, ch: string, status: "doing" | "done", w = 2): FontProject => ({
  ...f,
  glyphs: { ...f.glyphs, [ch]: { ...emptyGlyph(), status, objects: [{ ...satin(`${ch}1`, 1, 0, 1, -15, w), start: [1, 0], end: [1, -15] }] } },
});

(async () => {
  setLanguage("it");
  const off = install();
  await wireAppEngine();
  const store = memStore();
  setFontStore(() => store);
  const user = { ...useStore.getState().doc, name: "Il mio disegno", objects: [satin("mio", 10, 10, 30, 10, 2)] };
  useStore.getState().setDoc(user);
  const userDoc = useStore.getState().doc;
  const enter = () => menuItems().find((m) => m.id === "k.open")!.run();

  check(!canvasStrip("top") && !canvasStrip("bottom") && rows() === null && top() === "" && bottom() === "", "before entering: no strips, the canvas as Filum has it");

  // --- the strips only at step 3
  enter();
  check(!canvasStrip("top") && !canvasStrip("bottom"), "in the mode without a font open: no strips");
  let f = newFont();
  f.info = { ...f.info, name: "Banco", font_license: "OFL" };
  f = glyph(f, "A", "done");
  f = glyph(f, "H", "doing");
  f = glyph(f, "o", "done", 0.3);
  startFont(f);
  check(session().tappa === "setup" && !canvasStrip("top") && !canvasStrip("bottom"), "step 1: no strips");
  goTappa("letters");
  const tp = canvasStrip("top");
  const bt = canvasStrip("bottom");
  check(tp?.module === "k" && tp.height === CASSA_HEIGHT && bt?.module === "k" && bt.height === PROVA_HEIGHT, `step 3: the cassa above the canvas (${tp?.height} px), the test line below it (${bt?.height} px)`);
  check(rows() === `${CASSA_HEIGHT}px minmax(0, 1fr) ${PROVA_HEIGHT}px auto 36px`, "…fixed outside the canvas: the canvas gets smaller by their height");
  for (const x of ["outlines", "spacing", "save", "setup"] as const) {
    goTappa(x);
    check(!canvasStrip("top") && !canvasStrip("bottom"), `step ${x}: no strips`);
  }
  goTappa("letters");

  // --- the panel: the grid moved to the cassa
  const panel = renderToStaticMarkup(createElement(FontCreatorPanel));
  check(!panel.includes(">Lettere maestre<") && panel.includes('data-nova-anchor="k.cassa.pick"'), "step 3 in the panel: the grid is gone, it says to pick a letter in the cassa");

  // --- the cassa
  let m = top();
  check(/data-nova="k"/.test(m) && /data-nova-anchor="k.cassa"/.test(m), "the cassa is the module's (data-nova=\"k\")");
  check(CASSA_GROUPS.every((g) => m.includes(`data-group="${g.id}"`)) && /aria-selected="true"[^>]*data-group="masters"/.test(m), "one tab a group, the master letters first and shown");
  check(m.includes("Lettere maestre 2/7") && m.includes("Maiuscole 1/26") && m.includes("Minuscole 1/26"), "…each tab with how many are done (masters 2/7, capitals 1/26, lower case 1/26)");
  check(MASTER_LETTERS.every((ch) => cell(m, ch) !== "") && !cell(m, "B"), "one group at a time: the master letters A H M G o a p");
  check(/data-status="done"/.test(cell(m, "A")) && /data-status="doing"/.test(cell(m, "H")) && /data-status="todo"/.test(cell(m, "M")), "A done, H in progress, M to do");
  check(/success/.test(cell(m, "A")) && /warning\) 30%/.test(cell(m, "H")) && /background:var\(--paper\)/.test(cell(m, "M")), "…green, yellow, white");
  const masks = (mk: string) => (mk.match(/data-master="1"/g) ?? []).length;
  check(masks(m) === 5, `the mark on the master letters not done yet (${masks(m)}: H M G a p)`);
  // a warning: «o» too thin
  check(/data-warn="1"/.test(cell(m, "o")) && /2px solid var\(--warning\)/.test(cell(m, "o")) && !/data-warn/.test(cell(m, "A")), "a letter with a warning: orange border");
  // a click opens the letter
  const shown = canvasStrip("top");
  pickLetter("H");
  m = top();
  check(session().editing === "H" && /data-open="1"/.test(cell(m, "H")) && /2px solid var\(--accent\)/.test(cell(m, "H")), "a click opens the letter: a red border on it");
  check(!!shown && canvasStrip("top") === shown, "…the strips stay while a letter is open");
  setStatus("H", "done");
  for (const ch of MASTER_LETTERS) if (session().font.glyphs[ch]?.status !== "done") setStatus(ch, "done");
  m = top();
  check(masks(m) === 0, "all seven done: no mark left");
  setCassa("lower");
  m = top();
  check(!!cell(m, "z") && !cell(m, "A") && /aria-selected="true"[^>]*data-group="lower"/.test(m), "another tab: the lower case");
  setCassa("masters");

  // --- the test line
  check(session().prova === PROVA_SAMPLE && PROVA_SAMPLE === "AVATAR HOHO noon", "the test line starts with «AVATAR HOHO noon»");
  let b = bottom();
  check(/data-nova-anchor="k.prova"/.test(b) && b.includes(`value="${PROVA_SAMPLE}"`), "…in a field one can write in");
  const line = provaLine(session().font, PROVA_SAMPLE);
  check(line.length === 14 && line.filter((l) => !l.empty).map((l) => l.ch).join("") === "AAAHHoo", `drawn from the font's shapes: the letters digitized as they are (${line.filter((l) => !l.empty).map((l) => l.ch).join("")})`);
  check(line.every((l, i) => i === 0 || l.x > line[i - 1].x), "…one after the other, as the lettering sets them");
  check(/data-ch="A" data-done="1" color="var\(--paper-text\)"/.test(b) && /data-ch="V" data-done="0" color="var\(--muted\)"/.test(b), "the letters not done grey (V), the done ones in ink (A)");
  // live: a letter digitized now
  startFont(glyph(session().font, "V", "doing"), session().dir);
  goTappa("letters");
  b = bottom();
  check(provaLine(session().font, PROVA_SAMPLE).some((l) => l.ch === "V" && !l.empty) && /data-ch="V" data-done="0"/.test(b), "updated live: V digitized now, still grey until done");
  setStatus("V", "done");
  check(/data-ch="V" data-done="1"/.test(bottom()), "…in ink once done");
  setProva("Hon");
  b = bottom();
  check(b.includes('value="Hon"') && (b.match(/data-ch="/g) ?? []).length === 3, "one's own text");
  setProva(PROVA_SAMPLE);

  // --- «Esci»: the window as before entering
  closeFontCreator();
  if (session().closing) closeFontCreator();
  const { answerClose } = await import("./session");
  if (session().closing) await answerClose("discard");
  check(!activeModeBar() && !canvasStrip("top") && !canvasStrip("bottom") && rows() === null && top() === "" && bottom() === "" && renderToStaticMarkup(createElement(ModeBarSlot)) === "", "after «Esci»: no bar, no strips");
  check(useStore.getState().doc === userDoc, "…and the user's design back");

  // --- in English
  setLanguage("en");
  enter();
  goTappa("letters");
  m = top();
  check(m.includes("Master letters") && m.includes("Capitals") && bottom().includes(t("k.prova.label")) && t("k.prova.label") === "Test line", "the cassa and the test line in English");
  closeFontCreator();
  if (session().closing) await answerClose("discard");
  setLanguage("it");

  off();
  done("the cassa and the test line of step 3 (k-12)");
})();
