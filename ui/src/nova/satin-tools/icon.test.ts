// Module m, part 2 — test m.18 (contract, «m parte 2», 26/11): the «Dividi e
// dirigi» button shows a lowercase «a» with cut lines drawn in it (an SVG of
// module m, legible at 16 px); its texts in Italian and English do not change.

import { check, done } from "../core/testkit";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { drawingTool } from "../core/registry";
import { installSatinTools } from "./install";
import { SplitIcon } from "./icons";
import it from "./it.json";
import en from "./en.json";

const off = installSatinTools();
const tool = drawingTool("m.split");
check(!!tool && tool.icon === SplitIcon, "m.18: the «Dividi e dirigi» button uses module m's own icon");
const svg16 = renderToStaticMarkup(createElement(SplitIcon, { size: 16 }));
check(/^<svg[^>]* width="16" height="16"/.test(svg16) && svg16.includes('viewBox="0 0 24 24"'), "m.18: drawn at 16 px from a 24 × 24 design, like the rail's other icons");
check(svg16.includes('stroke="currentColor"') && svg16.includes('fill="none"'), "m.18: in the text colour (it follows the theme and the pressed state)");
check((svg16.match(/data-part="letter"/g) ?? []).length === 2, "m.18: the «a»: its belly, and its arch with the stem");
check((svg16.match(/data-part="cut"/g) ?? []).length === 2, "m.18: two cut lines drawn in it, between belly and stem");
// the texts: as they were, but the cut lines green (colours of 05/12), Canc/Del, and (B67) the click on the line before its end is dragged
check(it["m.tool.split"] === "Dividi e dirigi: trascina col tasto sinistro le linee di taglio (verdi), col destro le linee di direzione (rosse); per spostare una fine: clic sulla linea, poi trascina il pallino; Canc la cancella; Invio applica, Esc annulla" && en["m.tool.split"] === "Split and direct: drag with the left button for cut lines (green), with the right one for direction lines (red); to move an end: click the line, then drag its dot; Del deletes it; Enter applies, Esc cancels", "m.18: the button's texts in Italian and English (cut lines green, Canc/Del)");
off();
done("module m — split icon");
