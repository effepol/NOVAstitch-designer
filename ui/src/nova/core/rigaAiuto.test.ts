// NOVAstitch (module m for module 0, B80, B83): the hint line at the bottom of the canvas in a narrow window. It was one
// line from max(8, …): longer than the canvas, it went out on the right (at 900 px all of module m's hints). Now it
// goes on to a second line (and more) between its items («·»), never cut in the middle; an item longer than the line
// alone goes on between its words. The narrowest window to hold: 900 px.
//
// ra.1 a hint that fits stays one line, where it was (the same place as hintPosition), the cursor near it or not.
// ra.2 every hint of the catalogs (it, en), on the canvas of a 900, 1366 and 1920 px window: every line within the
//      canvas, the box inside it; the lines put together give the hint back; a line breaks between items, or, for an
//      item too long alone, between words.
// ra.3 several lines: the last at the bottom where the one line was; with the cursor on it, at the top.
// ra.4 the canvas draws the lines (interactive.ts uses hintLayout, every line); its 22 px of ruler still render.ts's.

import { check, done } from "./testkit";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { HINT_LINE, hintLayout, hintPosition } from "./canvasHint";

// an upper bound of the line's font (600 12px Inter): 5.73 px a character at most in the hints measured (B78); 6.2 here
const measure = (s: string) => s.length * 6.2;
const H = 600;

// ra.1
const one = hintLayout(1000, H, "Penna · clic per un punto", measure, null);
const old = hintPosition(1000, H, measure("Penna · clic per un punto"), null);
check(one.lines.length === 1 && Math.abs(one.lines[0].x - old.x) < 1e-9 && Math.abs(one.lines[0].y - old.y) < 1e-9, "ra.1 a hint that fits: one line, where it was");

// ra.1 (0's review): one line with the cursor near it, everywhere along the bottom: the same place as hintPosition
const tw = measure("Penna · clic per un punto");
let same = 0, tried = 0;
for (let y = H - 80; y <= H; y += 2) for (const x of [100, 500, 900]) {
  tried++;
  const L = hintLayout(1000, H, "Penna · clic per un punto", measure, [x, y]);
  const P = hintPosition(1000, H, tw, [x, y]);
  if (Math.abs(L.lines[0].y - P.y) < 1e-9 && Math.abs(L.lines[0].x - P.x) < 1e-9) same++;
}
check(same === tried, `ra.1 one line, the cursor near it: where hintPosition puts it (${same} of ${tried})`);

// ra.2 the hints of the catalogs
const SRC = path.join(process.cwd(), "src");
const cats: Record<string, string>[] = [];
const walk = (d: string): void => {
  for (const f of readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, f.name);
    if (f.isDirectory()) walk(p);
    else if (/^(it|en)\.json$/.test(f.name)) cats.push(JSON.parse(readFileSync(p, "utf8")));
  }
};
walk(path.join(SRC, "nova"));
const hints = [...new Set(cats.flatMap((c) => Object.entries(c).filter(([k, v]) => /\.hint\./.test(k) && typeof v === "string" && v.includes(" · ")).map(([, v]) => v)))];
check(hints.length >= 20, `ra.2 the hints of the catalogs read (${hints.length})`);
// the canvas of each window: the window less the side panels as at 1366 (367 px, measured: canvas 999 px)
for (const win of [900, 1366, 1920]) {
  const W = win - 367;
  let bad: string[] = [];
  let wrapped = 0;
  for (const h of hints) {
    const L = hintLayout(W, H, h, measure, null);
    if (L.lines.length > 1) wrapped++;
    const inside = L.box.x >= 0 && L.box.x + L.box.w <= W + 1e-9 && L.lines.every((l) => l.x >= L.box.x && l.x + measure(l.text) <= L.box.x + L.box.w + 1e-9);
    // put together with what was between them (« · » between items, « » inside an item too long alone)
    const back = L.lines.map((l, i) => (i ? l.joint : "") + l.text).join("") === h && L.lines.every((l, i) => !i || l.joint === " · " || l.joint === " ");
    if (!inside || !back) bad.push(h);
  }
  check(!bad.length, `ra.2 ${win} px window (canvas ${W} px): every line of every hint inside the canvas, nothing cut (${hints.length} hints, ${wrapped} on more lines) ${bad.slice(0, 2).join(" | ")}`);
}
// a line breaks between items: no line begins or ends with the separator
const long = "Dividi e dirigi · un capo: clic sulla linea, poi trascina il pallino · trascina inizio (○) e fine (□) · Canc cancella · Backspace toglie l'ultima";
const at900 = hintLayout(900 - 367, H, long, measure, null);
check(at900.lines.length >= 2 && at900.lines.every((l, i) => !/^·|·$/.test(l.text.trim()) && (!i || l.joint === " · ")) && at900.lines.map((l) => l.text).join(" · ") === long, `ra.2 Dividi e dirigi at 900 px: ${at900.lines.length} lines, broken between items (${JSON.stringify(at900.lines.map((l) => l.text))})`);

// ra.3 the place
const below = hintLayout(533, H, long, measure, null);
const last = below.lines[below.lines.length - 1];
check(Math.abs(last.y - (H - 22)) < 1e-9 && below.lines.every((l, i) => i === 0 || Math.abs(l.y - below.lines[i - 1].y - HINT_LINE) < 1e-9), "ra.3 several lines: the last at the bottom where the one line was, one line's height apart");
const onIt = hintLayout(533, H, long, measure, [266, H - 30]);
check(onIt.lines[0].y < 60, "ra.3 with the cursor on it: at the top");

// ra.4 the canvas (interactive.ts writes the ruler's 22 px: render.ts imports it, so it cannot import RULER from there)
const render = readFileSync(path.join(SRC, "canvas", "render.ts"), "utf8");
check(/export const RULER = 22;/.test(render) && /\+ 22;/.test(readFileSync(path.join(SRC, "canvas", "interactive.ts"), "utf8")), "ra.4 the ruler is still 22 px in render.ts, as interactive.ts takes it");
const interactive = readFileSync(path.join(SRC, "canvas", "interactive.ts"), "utf8");
check(/hintLayout\(/.test(interactive) && /for \(const l of .*lines\)/.test(interactive), "ra.4 interactive.ts draws the hint with hintLayout, every line");

done("Riga di aiuto in basso: a capo nelle finestre strette (B83)");
