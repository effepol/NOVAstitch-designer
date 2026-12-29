// Module k (Font Creator), k-10: the steps in the panel (interface 3B, approved 04/12).
// - without a font open the panel shows step 0 «Apertura» (new font, the fonts in FONT)
// - every command of the panel before the steps is reached from a step
// - a click on a step opens it; «Indietro» and «Avanti» go to the step before and after
// - entering with a font open goes back to the step one was at; after a restart too
//   (the program's settings, key «k.tappe», never the font's files)
// - a click on a warning in step 5 opens the letter in step 3
// - the «?» of every step opens its section of the manual's chapter 7.3, in the program's language
// - the textual «Guida passo passo» is gone

import { check, done } from "../core/testkit";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { setLanguage, t } from "../core/i18n";
import { openPrefs, type PrefsStore } from "../core/prefs";
import { memStore, satin, wireAppEngine } from "./fontkit";
import { emptyGlyph, newFont, type FontProject } from "./model";
import { FontCreatorPanel } from "./FontCreatorPanel";
import { RedBar } from "./RedBar";
import { closeFontCreator, composeAccentCell, goTappa, goToIssue, loadTappe, openCell, openSaved, saveCurrent, savedFonts, session, setFontStore, startFont, TAPPE_PREF, tappeWritten } from "./session";
import { TAPPE, ROW, type Tappa } from "./steps";
import { HELP_ANCHORS, helpUrl, openHelp } from "./help";
import { readFileSync } from "node:fs";
import path from "node:path";
import type { DesignObject } from "../../types";
import { setGuide } from "./guides";

const html = () => renderToStaticMarkup(createElement(FontCreatorPanel));
/** The red bar of the mode (k-11): the row of steps and «Esci». */
const bar = () => renderToStaticMarkup(createElement(RedBar));
const tappaShown = () => /data-nova-anchor="k.panel" data-tappa="([a-z]+)"/.exec(html())?.[1];
const glyph = (f: FontProject, ch: string, objects: DesignObject[]): FontProject => ({ ...f, glyphs: { ...f.glyphs, [ch]: { ...emptyGlyph(), status: "doing", objects } } });
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#x27;");
const has = (markup: string, key: string, vars?: Record<string, string>) => markup.includes(esc(t(key, vars)));

/** A settings file in memory: what a restart reads again. */
function memPrefs(): PrefsStore & { files: Map<string, string> } {
  const files = new Map<string, string>();
  return {
    files,
    read: async (n) => files.get(n) ?? null,
    write: async (n, x) => void files.set(n, x),
    rename: async (a, b) => void (files.set(b, files.get(a)!), files.delete(a)),
    remove: async (n) => void files.delete(n),
  };
}

(async () => {
  for (const lang of ["it", "en"] as const) setLanguage(lang);
  setLanguage("it");
  await wireAppEngine();
  const store = memStore();
  setFontStore(() => store);
  const prefsFile = memPrefs();
  loadTappe(await openPrefs(prefsFile));

  // --- step 0 without a font open
  check(tappaShown() === "open", `without a font open the panel shows step 0 (${tappaShown()})`);
  let m = html();
  check(has(m, "k.new") && has(m, "k.tappa.open") && !bar().includes('data-nova-anchor="k.tappe"'), "step 0: «Nuovo font»; the row of steps is not there yet");

  // a saved font, to open from step 0
  let f = newFont();
  f.info = { ...f.info, name: "Tappe Uno", font_license: "OFL" };
  f = glyph(f, "i", [satin("st", 1, 0, 1, -10.5, 1.9), satin("dot", 1, -12.5, 1, -13.8, 1.9)]);
  f = glyph(f, "a", [satin("bowl", 1, 0, 1, -10.5, 1.9)]);
  // a guide moved by hand (its «Ripristina»)
  f = { ...f, guides: setGuide(f.guides, "xHeight", 10) };
  startFont(f);
  check(session().tappa === "setup" && tappaShown() === "setup", "«Nuovo font» (or a font loaded): step 1 «Imposta»");
  await saveCurrent();
  check(session().dir === "FONT/Tappe Uno", "saved in FONT");
  closeFontCreator();
  startFont(newFont());
  // (a new font, then back to step 0 to open the saved one)
  goTappa("open");
  await savedFonts();
  m = html();
  check(m.includes(">Tappe Uno<"), "step 0 lists the fonts saved in FONT");

  // --- every command of the panel before the steps, reached from a step
  await openSaved("Tappe Uno");
  const seen: Record<Tappa, string> = {} as Record<Tappa, string>;
  for (const x of TAPPE) {
    goTappa(x);
    seen[x] = html();
  }
  // the open letter's tools: a letter of two pieces (the trim), an accented one (the accent)
  goTappa("letters");
  openCell("i");
  const cellI = html();
  composeAccentCell("à");
  const cellA = html();
  const all = Object.values(seen).join("") + cellI + cellA + bar();
  const commands: [string, string][] = [
    ["k.new", "Nuovo font"],
    ["k.folder", "Apri la cartella FONT"],
    ["k.exit", "Esci"],
    ["k.save", "Salva font"],
    ["k.nsd", "Esporta font .nsd"],
    ["k.zip", "Esporta zip per Inkscape"],
    ["k.check.run", "Controlla il font"],
    ["k.rtl.create", "Crea la versione da destra a sinistra"],
    ["k.load", "Carica contorni…"],
    ["k.guides.reset", "Ripristina una guida"],
    ["k.sheet.export", "Foglio di prova"],
    ["k.cell.close", "Chiudi la lettera"],
    ["k.apply.run", "Applica a tutte"],
    ["k.accent.compose", "Componi accento"],
  ];
  // («Rasafilo tra i pezzi» is in the same box, shown from the canvas's objects, which a static
  // render does not see: the open letter's box is checked here, the trim in tools.test.ts)
  check(cellI.includes('data-nova-anchor="k.cell"') && !Object.entries(seen).some(([x, h]) => x !== "letters" && h.includes('data-nova-anchor="k.cell"')), "the open letter's box (status, tools, «Torna al disegno») is in step 3");
  const missing = commands.filter(([k]) => !has(all, k, k === "k.accent.compose" ? { base: "a" } : undefined)).map(([, what]) => what);
  check(!missing.length, `every command of the panel is reached from a step (missing: ${missing.join(", ") || "none"})`);
  const anchors = ["k.load", "k.spacing", "k.try", "k.sheet", "k.check", "k.save", "k.nsd", "k.zip", "k.rtl", "k.apply", "k.exit", "k.new", "k.tappe"];
  const noAnchor = anchors.filter((a) => !all.includes(`data-nova-anchor="${a}"`));
  check(!noAnchor.length, `…and every part of it (${noAnchor.join(", ") || "all there"})`);
  check(has(seen.setup, "k.tab.info") && has(seen.setup, "k.tab.guides") && seen.setup.includes(esc(t("k.info.name"))), "step 1 «Imposta»: the font's information and its guides");
  check(seen.outlines.includes('data-nova-anchor="k.load"'), "step 2 «Contorni»: «Carica contorni…»");
  // (the characters are in the cassa above the canvas since k-12: banco.test.ts)
  check(seen.letters.includes('data-nova-anchor="k.cassa.pick"') && !seen.setup.includes('data-nova-anchor="k.cassa.pick"'), "step 3 «Lettere»: a letter to pick in the cassa, only there");
  check(seen.spacing.includes('data-nova-anchor="k.spacing"') && seen.spacing.includes('data-nova-anchor="k.try"') && seen.spacing.includes('data-nova-anchor="k.sheet"'), "step 4 «Spazio e prova»: spacing, trying, the test sheet");
  check(["k.check", "k.save", "k.nsd", "k.zip", "k.rtl"].every((a) => seen.save.includes(`data-nova-anchor="${a}"`)) && has(seen.save, "k.zip"), "step 5 «Controlla e salva»: check, save, .nsd, zip, right-to-left, the FONT folder");

  // --- the guide in text is gone
  check(!all.includes("Guida passo passo") && !all.includes('data-nova-anchor="k.steps"'), "the textual «Guida passo passo» is gone: the steps are the guide");

  // --- a click on a step opens it; «Indietro» and «Avanti»
  for (const x of ROW) {
    goTappa(x);
    html();
    check(tappaShown() === x && new RegExp(`aria-selected="true"[^>]*data-tappa="${x}"`).test(bar()), `a click on step ${TAPPE.indexOf(x)} «${t(`k.tappa.${x}`)}» opens it`);
  }
  goTappa("outlines");
  m = html();
  check(m.includes(esc(t("k.tappa.back", { to: t("k.tappa.setup") }))) && m.includes(esc(t("k.tappa.next", { to: t("k.tappa.letters") }))), "step 2: «Indietro: Imposta» and «Avanti: Lettere»");
  goTappa("save");
  check(!html().includes('data-nova-anchor="k.tappa.next"'), "step 5: no «Avanti»");
  check(seen.setup.includes(esc(t("k.tappa.back", { to: t("k.tappa.open") }))), "step 1: «Indietro» goes to step 0");

  // --- a click on a warning in step 5: the letter in step 3
  goTappa("save");
  goToIssue({ id: "x", kind: "thin", ch: "a", text: "", objId: undefined } as never);
  check(session().tappa === "letters" && session().editing === "a", "a click on a warning in step 5 opens the letter in step 3");

  // --- entering with a font open: the step one was at
  goTappa("spacing");
  closeFontCreator();
  await tappeWritten();
  check(tappaShown() === "spacing", "entering again with the font open: the step one was at");
  const kept = JSON.parse(prefsFile.files.get("nova-prefs.json") ?? "{}").values?.[TAPPE_PREF];
  check(kept?.["FONT/Tappe Uno"] === "spacing", `the step is kept in the program's settings, key ${TAPPE_PREF} (${JSON.stringify(kept)})`);
  check(![...store.files.entries()].some(([p, b]) => p.startsWith("FONT/Tappe Uno/") && /k\.tappe|"tappa"/.test(new TextDecoder().decode(b))), "…not in the font's files");
  // a restart: the settings read again, the font opened again
  startFont(newFont());
  loadTappe(await openPrefs(prefsFile));
  await openSaved("Tappe Uno");
  check(session().tappa === "spacing" && tappaShown() === "spacing", "after a restart, opening the font again: the step one was at");

  // --- the «?»
  const wiki = "https://github.com/effepol/novastitch-designer/wiki/07-03-font-creator";
  const expected: Record<Tappa, string> = { open: "font-creator", setup: "tappa-imposta", outlines: "tappa-contorni", letters: "tappa-lettere", spacing: "tappa-spazio", save: "tappa-salva" };
  for (const lang of ["it", "en"] as const) {
    const chapter = readFileSync(path.resolve(process.cwd(), "..", "docs", "wiki", `07-03-font-creator.${lang}.md`), "utf8");
    for (const x of TAPPE) {
      const url = helpUrl(x, lang);
      check(url === `${wiki}.${lang}#${expected[x]}`, `${lang}: the «?» of step ${TAPPE.indexOf(x)} opens ${url}`);
      check(chapter.includes(`<a id="${HELP_ANCHORS[x]}"></a>`), `${lang}: …its anchor «${HELP_ANCHORS[x]}» is in the chapter (07-03-font-creator.${lang}.md)`);
    }
  }
  const opened: string[] = [];
  for (const x of TAPPE) await openHelp(x, async (u) => void opened.push(u));
  check(opened.join() === TAPPE.map((x) => `${wiki}.it#${expected[x]}`).join(), "every step has its «?», in the program's language (Italian here)");
  check(TAPPE.every((x) => {
    goTappa(x);
    return html().includes('data-nova-anchor="k.tappa.help"');
  }), "…shown in every step");

  // --- in English too
  setLanguage("en");
  goTappa("letters");
  m = html();
  check(bar().includes(">3 Letters") && m.includes("3 · Letters") && m.includes("Next: Spacing and test"), "the steps in English");
  setLanguage("it");

  done("steps in the panel (k-10)");
})();
