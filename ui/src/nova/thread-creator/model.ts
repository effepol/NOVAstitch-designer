// Module q, Filati Creator: a thread chart's data seen as the list of colours a
// person edits. Pure functions: what a colour has that this program does not
// know stays with it.

import { hexToRgb, normHex } from "../../lib/colorMath";
import type { Data, Preset } from "../preset-files/types";

/** A colour of the chart, as in the file. */
export interface Colour {
  name: string;
  /** "#rrggbb" */
  color: string;
  code?: string;
  [other: string]: unknown;
}

export const coloursOf = (d: Data): Colour[] => (Array.isArray(d.threads) ? (d.threads as Colour[]) : []);
export const withColours = (d: Data, threads: Colour[]): Data => ({ ...d, threads });
export const newData = (threads: Colour[] = [], brand = ""): Data => ({ brand, threads });

/** A colour of its own: no code is no field. */
export const colour = (name: string, code: string, color: string): Colour => ({ name: name.trim(), color: color.toLowerCase(), ...(code.trim() ? { code: code.trim() } : {}) });

/** The brand or the series; an empty series is no field. */
export function withText(d: Data, field: "brand" | "series", v: string): Data {
  const { [field]: _old, ...rest } = d;
  return field === "series" && !v ? rest : { ...rest, [field]: v };
}

/** Change one colour. A new colour is no longer the one that was measured: its Lab values go. */
export function edited(c: Colour, p: Partial<Pick<Colour, "name" | "code" | "color">>): Colour {
  const next: Colour = { ...c, ...p };
  if (p.code !== undefined && !p.code) delete next.code;
  if (p.color !== undefined && p.color.toLowerCase() !== c.color.toLowerCase()) delete next.lab;
  return next;
}
export const editAt = (d: Data, at: number, p: Parameters<typeof edited>[1]): Data => withColours(d, coloursOf(d).map((c, i) => (i === at ? edited(c, p) : c)));

export function insertAt(d: Data, at: number, add: Colour[]): Data {
  const list = [...coloursOf(d)];
  list.splice(at, 0, ...add);
  return withColours(d, list);
}
export const removeAt = (d: Data, at: number): Data => withColours(d, coloursOf(d).filter((_, i) => i !== at));
/** The colour at `from` goes to be the one at `to`. */
export function moved(d: Data, from: number, to: number): Data {
  const list = [...coloursOf(d)];
  if (from === to || !list[from] || to < 0 || to >= list.length) return d;
  list.splice(to, 0, ...list.splice(from, 1));
  return withColours(d, list);
}

// ---- the order

export type Order = "code" | "name" | "hue";
/** Less coloured than this (share of the full colour) is a grey, in order of light. */
const GREY = 0.12;

function hueKey(hex: string): [number, number, number] {
  const [r, g, b] = hexToRgb(hex).map((v) => v / 255);
  const [hi, lo] = [Math.max(r, g, b), Math.min(r, g, b)];
  const span = hi - lo;
  if (span < GREY) return [0, 0, -hi];
  const h = hi === r ? ((g - b) / span + 6) % 6 : hi === g ? (b - r) / span + 2 : (r - g) / span + 4;
  return [1, Math.round(h * 4), -hi];
}
const natural = new Intl.Collator("en", { numeric: true, sensitivity: "base" });

/** In order; those equal keep the order they had, those without a code go last. */
export function sorted(d: Data, by: Order): Data {
  const list = [...coloursOf(d)];
  if (by === "name") list.sort((a, b) => natural.compare(a.name, b.name));
  else if (by === "code") list.sort((a, b) => Number(!a.code) - Number(!b.code) || natural.compare(a.code ?? "", b.code ?? ""));
  else {
    const keys = new Map(list.map((c) => [c, hueKey(c.color)]));
    list.sort((a, b) => {
      const [x, y] = [keys.get(a)!, keys.get(b)!];
      return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
    });
  }
  return withColours(d, list);
}

// ---- the search

const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
/** The places of the colours whose name or code has the words, or that are that #colour. */
export function found(list: Colour[], text: string): number[] {
  const q = plain(text.trim());
  const hex = q.startsWith("#") ? normHex(q) : null;
  const words = q.split(/\s+/).filter(Boolean);
  return list.flatMap((c, i) => {
    const own = plain(`${c.code ?? ""} ${c.name} ${c.color}`);
    return (hex ? c.color.toLowerCase() === hex : words.every((w) => own.includes(w))) ? [i] : [];
  });
}

// ---- what to say before saving

const same = (c: Colour) => JSON.stringify([c.name, c.code ?? "", c.color.toLowerCase()]);

/** The codes more than one colour has, with the places of those colours. */
export function doubleCodes(list: Colour[]): { code: string; at: number[] }[] {
  const by = new Map<string, number[]>();
  list.forEach((c, i) => c.code && by.set(c.code, [...(by.get(c.code) ?? []), i]));
  return [...by].filter(([, at]) => at.length > 1).map(([code, at]) => ({ code, at }));
}
/** The places of the colours that are there already, equal in all, higher in the list. */
export function repeated(list: Colour[]): number[] {
  const seen = new Set<string>();
  return list.flatMap((c, i) => (seen.size === seen.add(same(c)).size ? [i] : []));
}
export function withoutRepeated(d: Data): Data {
  const gone = new Set(repeated(coloursOf(d)));
  return withColours(d, coloursOf(d).filter((_, i) => !gone.has(i)));
}
export const nameless = (list: Colour[]): number[] => list.flatMap((c, i) => (c.name ? [] : [i]));
/** Every colour without a name gets its code as one, or its #colour. */
export const codesAsNames = (d: Data): Data => withColours(d, coloursOf(d).map((c) => (c.name ? c : { ...c, name: c.code || c.color.toUpperCase() })));

// ---- the .gpl palette, for other programs

const field = (s: string) => s.replace(/[\t\r\n]+/g, " ").trim();
/** As the program writes its palettes (lib/threadTools.ts): the comment before each colour keeps name and code apart. */
export function gplOf(p: Preset): string {
  const lines = ["GIMP Palette", `Name: ${field(p.name)}`, "Columns: 4", "# RGB Value\tColor Name Number"];
  for (const c of coloursOf(p.data)) {
    const [name, code] = [field(c.name), field(c.code ?? "")];
    lines.push(`# Filum:\t${name}\t${code}\t${field(p.name)}`);
    lines.push(`${hexToRgb(c.color).map((v) => String(v).padStart(3)).join("\t")}\t${[name, code].filter(Boolean).join(" ")}`);
  }
  return lines.join("\n") + "\n";
}
