// Module m — the corner buttons' hints in the program's language (contract,
// «Correzioni della build 0.3.0-3», point 8, 03/12): in Italian each style's hint
// names it in Italian, in English in English. Checked on the buttons as drawn.

import { check, done } from "../core/testkit";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { setLanguage } from "../core/i18n";
import { CornerButtons } from "./CornerButtons";
import "./texts";

const hints = (): Record<string, string> => {
  const html = renderToStaticMarkup(createElement(CornerButtons, { id: "S" }));
  const out: Record<string, string> = {};
  for (const m of html.matchAll(/<button[^>]*data-nova-anchor="m\.corners\.(\w+)"[^>]*title="([^"]*)"/g)) out[m[1]] = m[2].replace(/&#x27;/g, "'");
  return out;
};
const NAMES = {
  it: { normal: "Angoli normali", mitred: "Angoli a ugnatura", capped: "Angoli a cappuccio", overlap: "Angoli sovrapposti" },
  en: { normal: "Normal corners", mitred: "Mitred corners", capped: "Capped corners", overlap: "Overlap corners" },
} as const;
for (const lang of ["it", "en"] as const) {
  setLanguage(lang);
  const h = hints();
  for (const [style, name] of Object.entries(NAMES[lang])) check(!!h[style] && h[style].startsWith(name + ":"), `${lang}: the hint of «${style}» names it «${name}» (${h[style]?.slice(0, 40)})`);
  if (lang === "it") check(Object.values(h).every((x) => !/Mitred|Capped|Overlap/.test(x)), "it: no English style name in the hints");
}
setLanguage("en");
done("module m — the corner buttons' hints");
