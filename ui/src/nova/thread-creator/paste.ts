// Module q, Filati Creator: a list copied from a spreadsheet (or a CSV) made
// into colours. Which column is what is read from the headings when there are,
// else from what the cells hold: the colour is the one that reads as a colour,
// the code comes before the name.

import { rgbToHex } from "../../lib/colorMath";
import { colour, type Colour } from "./model";

export interface Pasted {
  colours: Colour[];
  /** The lines (from 1) with something in them but no colour that can be read. */
  skipped: number[];
}

/** Cells of a text: tabs as a spreadsheet copies them, else ; or , outside quotes and brackets. */
export function cells(text: string): { line: number; cells: string[] }[] {
  const outside = text.replace(/"[^"]*"|\([^)]*\)/g, "");
  const sep = outside.includes("\t") ? "\t" : outside.includes(";") ? ";" : ",";
  const rows: { line: number; cells: string[] }[] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  let deep = 0;
  let line = 1;
  let began = 1;
  const endRow = () => {
    row.push(cell.trim());
    if (row.some(Boolean)) rows.push({ line: began, cells: row });
    [row, cell, deep, began] = [[], "", 0, line + 1];
  };
  const s = text.replace(/\r\n?/g, "\n");
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c === '"' && s[i + 1] === '"') [cell, i] = [cell + '"', i + 1];
      else if (c === '"') quoted = false;
      else cell += c === "\n" ? " " : c;
      if (c === "\n") line++;
    } else if (c === '"' && !cell.trim()) quoted = true;
    else if (c === "\n") {
      endRow();
      line++;
    } else if (c === sep && !deep) {
      row.push(cell.trim());
      cell = "";
    } else {
      if (c === "(") deep++;
      if (c === ")") deep = Math.max(0, deep - 1);
      cell += c;
    }
  }
  endRow();
  return rows;
}

const byte = (s: string) => /^\d{1,3}$/.test(s) && Number(s) < 256;

/** "#rrggbb", "rrggbb", "#rgb", "rgb(1, 2, 3)", "1, 2, 3"; null: not a colour. */
export function readColour(s: string): string | null {
  const v = s.trim().toLowerCase();
  if (/^#?[0-9a-f]{6}$/.test(v)) return `#${v.replace("#", "")}`;
  if (/^#[0-9a-f]{3}$/.test(v)) return `#${v.slice(1).replace(/./g, "$&$&")}`;
  const parts = v.replace(/^rgb\s*\(?|\)$/g, "").trim().split(/[\s,;/]+/);
  return parts.length === 3 && parts.every(byte) ? rgbToHex(parts.map(Number)) : null;
}

type What = "code" | "name" | "color" | "r" | "g" | "b";
const HEADINGS: Record<What, RegExp> = {
  code: /^(cod(ice|e)?\.?|n(\.|°|r\.?|o\.?|um(ero|ber)?\.?)?|art(icolo)?\.?|number|no|ref(erence)?\.?|#)$/,
  color: /^(colou?r|colore|hex|html|rgb|#?rrggbb|esadecimale|colou?r (code|hex)|hex (code|colou?r))$/,
  name: /^(nome?|name|descri(zione|ption)|(colou?r|thread) name|nome (del )?colore|denominazione)$/,
  r: /^(r|red|rosso)$/,
  g: /^(g|green|verde)$/,
  b: /^(b|blue|blu)$/,
};
const headingOf = (s: string): What | null => (Object.keys(HEADINGS) as What[]).find((k) => HEADINGS[k].test(s.trim().toLowerCase())) ?? null;

type Columns = Partial<Record<What, number>>;

/** What each column is, from what the cells hold. */
function guess(rows: string[][]): Columns {
  const width = Math.max(...rows.map((r) => r.length));
  const all = Array.from({ length: width }, (_, i) => i);
  const share = (i: number, ok: (s: string) => boolean) => rows.filter((r) => ok(r[i] ?? "")).length / rows.length;
  const out: Columns = {};
  // a code of six digits reads as a colour too: one with # wins, then the last
  // with letters a–f (a code is often digits only), then the last
  const reads = all.filter((i) => share(i, (s) => !!readColour(s)) > 0.5);
  const color = reads.filter((i) => share(i, (s) => /^(#|rgb)/i.test(s)) > 0.5).pop() ?? reads.filter((i) => share(i, (s) => /[a-f]/i.test(s)) > 0.5).pop() ?? reads.pop();
  let used: number[] = [];
  if (color !== undefined) [out.color, used] = [color, [color]];
  else {
    const r = all.filter((i) => [i, i + 1, i + 2].every((k) => share(k, byte) > 0.5)).pop();
    if (r === undefined) return out;
    [out.r, out.g, out.b, used] = [r, r + 1, r + 2, [r, r + 1, r + 2]];
  }
  const rest = all.filter((i) => !used.includes(i) && share(i, Boolean) > 0);
  // alone, it is the code when it looks like one: digits, no spaces
  if (rest.length === 1) out[share(rest[0], (s) => /\d/.test(s) && !/\s/.test(s)) > 0.5 ? "code" : "name"] = rest[0];
  else {
    [out.code, out.name] = rest;
    const digits = (i: number) => share(i, (s) => /\d/.test(s));
    if (rest.length > 1 && digits(rest[1]) > 0.5 && digits(rest[0]) < 0.5) [out.code, out.name] = [out.name, out.code];
  }
  return out;
}

export function pasted(text: string): Pasted {
  let rows = cells(text);
  if (!rows.length) return { colours: [], skipped: [] };
  let cols: Columns = {};
  const head = rows[0].cells.map(headingOf);
  if (!rows[0].cells.some(readColour) && head.filter(Boolean).length >= 2) {
    head.forEach((h, i) => h && cols[h] === undefined && (cols[h] = i));
    rows = rows.slice(1);
  }
  if (cols.color === undefined && (cols.r === undefined || cols.g === undefined || cols.b === undefined)) {
    // the headings say no colour: the cells do; a code or a name they say is kept
    const { code, name } = cols;
    if (rows.length) cols = { ...guess(rows.map((r) => r.cells)), ...(code !== undefined ? { code } : {}), ...(name !== undefined ? { name } : {}) };
  }
  const colours: Colour[] = [];
  const skipped: number[] = [];
  for (const { line, cells: c } of rows) {
    const at = (k: What) => (cols[k] === undefined ? "" : (c[cols[k]!] ?? ""));
    const hex = cols.color !== undefined ? readColour(at("color")) : [at("r"), at("g"), at("b")].every(byte) ? rgbToHex([at("r"), at("g"), at("b")].map(Number)) : null;
    if (hex) colours.push(colour(at("name"), at("code"), hex));
    else skipped.push(line);
  }
  return { colours, skipped };
}
