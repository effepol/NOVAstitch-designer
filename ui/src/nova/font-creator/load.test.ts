// Module k (Font Creator), part k-4: «Carica contorni» in the panel's session.
// SVG files go into their cells at once, a group with no character waits in the
// list until the user assigns it, a TTF/OTF waits for its characters to be
// ticked, «non sono l'autore» marks the font (k.3, k.6, k.23, k.39).

import { readFileSync } from "node:fs";
import path from "node:path";
import { check, done } from "../core/testkit";
import { setLanguage } from "../core/i18n";
import { wasmEngine } from "./fontkit";
import { newFont } from "./model";
import { assignOutline, loadFontChars, loadOutlines, session, startFont } from "./session";

const head = '<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" width="100mm" height="50mm" viewBox="0 0 100 50">';
const enc = new TextEncoder();
const box = (x: number) => `<path d="M${x} 40 L${x} 10 L${x + 8} 10 L${x + 8} 40 Z"/>`;

(async () => {
  setLanguage("it");
  startFont(newFont());
  const svg = `${head}<g inkscape:label="A">${box(5)}</g><g inkscape:label="B">${box(20)}</g><g>${box(35)}</g></svg>`;
  const ttf = new Uint8Array(readFileSync(path.join(process.cwd(), "public", "fonts", "Nunito-Variable.ttf")));
  const pending = await loadOutlines(
    [
      { name: "lettere.svg", bytes: enc.encode(svg) },
      { name: "Nunito.ttf", bytes: ttf },
    ],
    true,
    wasmEngine,
  );
  let f = session().font;
  check(f.glyphs.A.reference.length === 1 && f.glyphs.B.reference.length === 1, "k.39 the SVG's groups A and B in their cells");
  check(f.unassigned.length === 1, "k.39 …the group with no name in the list to assign");
  check(/Caricati: A B/.test(session().message?.text ?? "") && session().message?.kind === "ok", `what was loaded is said (${session().message?.text})`);
  check(f.notAuthor && /Nunito/.test(String(f.info.original_font)) && String(f.info.font_license).length > 0, "k.6 not the author: the font says so, the source's name and licence prefilled");
  check(pending !== null && pending.chars.includes("x") && !f.glyphs.x, "k.23 the TTF waits for its characters to be ticked: nothing loaded yet");

  loadFontChars(pending!, ["x"]);
  f = session().font;
  check(f.glyphs.x.reference.length > 0 && !f.glyphs.H, "k.23 the ticked character only");

  assignOutline(f.unassigned[0].id, "C");
  f = session().font;
  check(f.glyphs.C.reference.length === 1 && f.unassigned.length === 0 && session().dirty, "k.39 the group assigned by hand goes into cell C, out of the list");

  done("load outlines (k-4)");
})();
