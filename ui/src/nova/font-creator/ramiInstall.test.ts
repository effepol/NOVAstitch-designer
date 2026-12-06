// Module k (Font Creator): the lettering «a rami» in the program (k.59; module 0's registerTextPass, #280).
// - installed, module k's pass sews each letter right after the layout (runTextPasses, as generateText does)
// - with `before` (an edit), the starts and ends by hand follow the letters (renumbered in every object's spec)
// - the commands of module b's menu and markers are registered (k.lettering.split, k.lettering.setEnds)
// k.60 its section in a lettering's properties (module 0's slot "lettering"): embroidery fonts only;
//      the rule for S/E and the link between letters; «Togli S/E a mano» only with starts or ends by hand;
//      the new nova keeps the other choices and leaves out the unset ones
// - removed with the module: no pass, no command; the lettering as the layout makes it

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { check, done } from "../core/testkit";
import { setLanguage } from "../core/i18n";
import { NovaSlot } from "../core/Slot";
import { novaWith } from "./LetteringSection";
import { runTextPasses, textPasses } from "../core/textPasses";
import { getCommand } from "../core/commands";
import { install } from "./install";
import { isLetterLink, letterMarkers, setManual, lettersOf, type LetteringNova } from "./lettering";
import { laidLettering } from "./letteringFixture";
import type { TextNova } from "../../lib/text";

(async () => {
  const off = install();
  check(textPasses().some((p) => p.id === "k.rami" && p.module === "k"), "k.59 module k's text pass registered");
  const a = laidLettering("ciao", "g59");
  const sewn = await runTextPasses(a.spec, a.objs, {});
  check(sewn.some(isLetterLink) && letterMarkers(sewn)?.length === 4, "k.59 after the layout each letter sewn as a group (links inside the c, a, o)");
  const withS = setManual({}, lettersOf(a.objs)!, 0, "start", [6, 2]) as TextNova;
  const prior = await runTextPasses({ ...a.spec, nova: withS }, laidLettering("ciao", "g59", withS).objs, {});
  const b = laidLettering("Bciao", "g59", withS);
  const after = await runTextPasses(b.spec, b.objs, { before: prior });
  const m = (after[0].text?.nova as LetteringNova | undefined)?.manual;
  check(!!m && Object.keys(m).join() === "2" && m["2"].char === "c" && after.every((o) => o.text?.nova === after[0].text?.nova), `k.59 an edit («ciao» → «Bciao»): the S by hand stays on the c, in every object's spec (${JSON.stringify(m)})`);
  check(!!getCommand("k.lettering.split") && !!getCommand("k.lettering.setEnds"), "k.59 module b's commands registered");
  setLanguage("it");
  const props = (nova: TextNova | undefined, embroidery = true) => ({ group: "g59", spec: { ...a.spec, ...(nova ? { nova } : {}) }, objects: sewn, embroidery });
  const html = (nova?: TextNova, embroidery = true) => renderToStaticMarkup(createElement(NovaSlot<"lettering">, { name: "lettering", props: props(nova, embroidery) }));
  const h0 = html();
  check(h0.includes('data-nova="k"') && h0.includes("Lettere a rami") && h0.includes("Come nel font") && h0.includes("Fra le lettere") && !h0.includes("Togli S/E a mano"), "k.60 the section in the lettering's properties, marked k: the rule and the link, no reset without S/E by hand");
  check(html(withS).includes("S/E a mano: 1") && html(withS).includes("Togli S/E a mano"), "k.60 with S/E by hand: how many, and the button to remove them");
  check(!html(undefined, false).includes("Lettere a rami"), "k.60 not an embroidery font: no section");
  check(JSON.stringify(novaWith({ ends: "near", manual: withS.manual, split: true }, { manual: undefined, link: "trim" })) === '{"ends":"near","split":true,"link":"trim"}', "k.60 the new nova: the change on top, the others kept, the unset ones left out");
  off();
  check(!textPasses().some((p) => p.id === "k.rami") && !getCommand("k.lettering.split") && !getCommand("k.lettering.setEnds"), "k.59 removed with the module: no pass, no command");
  const plain = await runTextPasses(a.spec, a.objs, {});
  check(plain.length === a.objs.length && !plain.some(isLetterLink), "k.59 …the lettering as the layout makes it");
  done("the lettering «a rami» in the program (k.59)");
})();
