// Module m — the corner buttons' hints in the program's language (contract,
// «Correzioni della build 0.3.0-3», point 8, 03/12): in Italian each style's hint
// names it in Italian, in English in English; so do the buttons (Signor Poletti,
// 03/12: «Angolo mitrale», «Angoli mitrali»). Checked on the buttons as drawn.

import { check, done } from "../core/testkit";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { setLanguage } from "../core/i18n";
import { CornerButtons } from "./CornerButtons";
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
setLanguage("en");
done("module m — the corner buttons' hints");
