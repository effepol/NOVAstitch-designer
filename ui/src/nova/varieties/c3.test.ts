// Contract test c.3 (corrections 0.2, point 3; module n): the pictures of the
// varieties in the light and the dark theme. Their lines take the theme's text
// colour (--text), the needle points stay red; the picture is inline, so the
// theme's colours reach it and it changes with the theme by itself.

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { planOf } from "../worksheet/testkit";
import { ThumbView } from "./Panel";
import { LINE_COLOR, NEEDLE_RED, planSvg, sampleDoc } from "./thumbs";
import { varietyPatch } from "./varieties";

const svg = planSvg(planOf(sampleDoc("tatami", varietyPatch("tatami", null))));
check(/<path [^>]*stroke="currentColor"/.test(svg), "c.3 le linee della miniatura hanno il colore corrente (currentColor), nessun colore fisso");
check(!/#333\b|#303231|#000000?\b/i.test(svg), "c.3 nessun grigio scuro fisso nella miniatura");
check(svg.includes(`stroke="${NEEDLE_RED}"`) && NEEDLE_RED.toLowerCase() === "#cc1219", "c.3 i punti d'ago restano rossi");

const html = renderToStaticMarkup(createElement(ThumbView, { kind: "tatami", svg }));
check(LINE_COLOR === "var(--text)" && html.includes("color:var(--text)"), "c.3 la scatola della miniatura dà il colore del testo del tema");
check(!html.includes("<img") && html.includes("<svg"), "c.3 la miniatura è inline (in un <img> i colori del tema non arrivano)");

// the two themes: the line colour is the theme's --text, readable on the panel
const css = readFileSync(path.resolve(process.cwd(), "src/styles.css"), "utf8");
const block = (sel: string) => {
  const i = css.indexOf(sel);
  return i < 0 ? "" : css.slice(i, css.indexOf("}", i));
};
const token = (b: string, name: string) => b.match(new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})`))?.[1] ?? "";
const lum = (hex: string) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const contrast = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
for (const [theme, sel] of [["chiaro", '[data-theme="light"] {'], ["scuro", '[data-theme="dark"] {']] as const) {
  const b = block(sel);
  const text = token(b, "--text");
  const panel = token(b, "--panel");
  const r = contrast(text, panel);
  check(!!text && !!panel && r >= 4.5, `c.3 tema ${theme}: linee = --text ${text} sul pannello ${panel}, contrasto ${r.toFixed(1)}:1 (≥ 4,5)`);
}
const light = block('[data-theme="light"] {');
const dark = block('[data-theme="dark"] {');
check(token(light, "--text") !== token(dark, "--text"), "c.3 il colore delle linee cambia con il tema");

done("c.3 miniature delle varietà nei due temi");
