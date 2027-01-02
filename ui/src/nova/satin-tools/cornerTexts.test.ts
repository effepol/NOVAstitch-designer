// Module m — the corner buttons' hints in the program's language (contract,
// «Correzioni della build 0.3.0-3», point 8, 03/12): in Italian each style's hint
// names it in Italian, in English in English; so do the buttons (the human decision-maker,
// 03/12: «Angolo mitrale», «Angoli mitrali»). Checked on the buttons as drawn. The
// catalogue says «sottopunto»; a group made from a fill has its satin's corners
// (build 0.3.0-3, 04/12).

import { check, done } from "../core/testkit";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { setLanguage } from "../core/i18n";
import { CornerButtons } from "./CornerButtons";
import { readFileSync } from "node:fs";
import path from "node:path";
import { useStore, emptyDoc } from "../../store";
import type { DesignObject, Vec2 } from "../../types";
import { runCommand } from "../core/commands";
import { registerSatinToolCommands } from "./commands";
import { splitGroupOf } from "./group";
import { cornerCount, cornerStyleOf } from "./corners";
import "./texts";

/** The buttons' own words. */
const labels = (): Record<string, string> => {
  const html = renderToStaticMarkup(createElement(CornerButtons, { id: "S" }));
  const out: Record<string, string> = {};
  for (const m of html.matchAll(/<button[^>]*data-nova-anchor="m\.corners\.(\w+)"[^>]*>([^<]*)<\/button>/g)) out[m[1]] = m[2];
  return out;
};
const LABELS = {
  it: { normal: "Normale", mitred: "Mitrale", capped: "A cappuccio", overlap: "Sovrapposto" },
  en: { normal: "Normal", mitred: "Mitred", capped: "Capped", overlap: "Overlap" },
} as const;
const hints = (): Record<string, string> => {
  const html = renderToStaticMarkup(createElement(CornerButtons, { id: "S" }));
  const out: Record<string, string> = {};
  for (const m of html.matchAll(/<button[^>]*data-nova-anchor="m\.corners\.(\w+)"[^>]*title="([^"]*)"/g)) out[m[1]] = m[2].replace(/&#x27;/g, "'");
  return out;
};
const NAMES = {
  it: { normal: "Angoli normali", mitred: "Angoli mitrali", capped: "Angoli a cappuccio", overlap: "Angoli sovrapposti" },
  en: { normal: "Normal corners", mitred: "Mitred corners", capped: "Capped corners", overlap: "Overlap corners" },
} as const;
for (const lang of ["it", "en"] as const) {
  setLanguage(lang);
  const h = hints();
  for (const [style, name] of Object.entries(NAMES[lang])) check(!!h[style] && h[style].startsWith(name + ":"), `${lang}: the hint of «${style}» names it «${name}» (${h[style]?.slice(0, 40)})`);
  const l = labels();
  check(Object.entries(LABELS[lang]).every(([k, v]) => l[k] === v), `${lang}: the buttons read ${Object.values(LABELS[lang]).join(" / ")} (${JSON.stringify(l)})`);
  if (lang === "it") check(Object.values(h).every((x) => !/Mitred|Capped|Overlap/.test(x)), "it: no English style name in the hints");
}
// the Italian catalogue says «sottopunto», as the program does (build 0.3.0-3, 04/12)
const it = JSON.parse(readFileSync(path.join(process.cwd(), "src", "nova", "satin-tools", "it.json"), "utf8")) as Record<string, string>;
check(Object.values(it).every((v) => !/sottofondo/i.test(v)) && it["m.split.contour"] === "sottopunto di contorno", `the Italian catalogue has no «sottofondo» (${it["m.split.contour"]})`);

// a group made from a fill: its corners are counted on its satin (build 0.3.0-3, 04/12)
const L: DesignObject = {
  id: "L",
  name: "L",
  thread: "T1",
  visible: true,
  locked: false,
  paths: [{ closed: true, nodes: ([[0, 0], [20, 0], [20, 4], [4, 4], [4, 20], [0, 20]] as Vec2[]).map((p) => ({ p })) }],
  stitch: { type: "fill", method: "tatami", angle: 0, rowSpacing: 0.4, maxStitchLength: 3, underlay: true } as DesignObject["stitch"],
  trimAfter: false,
  stopAfter: false,
};
const off = registerSatinToolCommands();
const st = () => useStore.getState();
st().setDoc({ ...emptyDoc(), threads: [{ id: "T1", name: "Rosso", color: "#cc0000", brand: "", code: "" }], objects: [L] });
runCommand("m.split.apply", { id: "L", cuts: [], directions: [] });
const piece = () => st().doc.objects.find((o) => o.stitch.type === "satin")!;
check(!!piece() && !!splitGroupOf(st().doc, piece().id), "an L-shaped fill made into a «Dividi e dirigi» group");
check(cornerCount(st().doc, piece().id) === 1, `the group's satin has its sharp corner (${cornerCount(st().doc, piece().id)})`);
let told = "";
const toast0 = st().toast;
useStore.setState({ toast: ((m: string) => (told = m)) as typeof toast0 });
setLanguage("it");
const html = renderToStaticMarkup(createElement(CornerButtons, { id: piece().id }));
// the four types' buttons (beside them «Rendi modificabile», rev 2205)
const typeButtons = html.match(/<button[^>]*data-nova-anchor="m\.corners\.(normal|mitred|capped|overlap)"[^>]*>/g) ?? [];
check(typeButtons.length === 4 && typeButtons.every((b) => !/disabled/.test(b)), "the four corner buttons are shown, active");
runCommand("m.corners.apply", { id: piece().id, style: "mitred" });
useStore.setState({ toast: toast0 });
const g = splitGroupOf(st().doc, piece().id)!;
check(told === "" && g.cuts.length === 1 && cornerStyleOf(st().doc, piece().id) === "mitred", `«Mitrale» on it works: one cut, the buttons show it (${g.cuts.length} cuts, ${told || "no message"})`);
runCommand("m.corners.apply", { id: piece().id, style: "overlap" });
check(cornerStyleOf(st().doc, piece().id) === "overlap" && (splitGroupOf(st().doc, piece().id)!.laps ?? []).length === 1, "…and another style replaces it");
off();

setLanguage("en");
done("module m — the corner buttons' hints");
