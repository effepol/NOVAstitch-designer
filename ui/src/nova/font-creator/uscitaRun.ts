// NOVAstitch (module p, board P19–P22): the exit check in «Controlla il font». Every letter is sewn as the program sews
// it (the lettering, with the modules' passes, and the engine), at the font's smallest size and at its largest, and
// measured with module v's rules (uscita.ts, controllo.py and righe.py written again): thread left on top, thread over
// the hole of the letter, stitches that stick out of the satin, columns that do not get sewn, trims and jumps more than
// the pieces need, pieces with no stitches; then the rows of 5–10 letters of righe.py, at the same two sizes.
//
// Levels (P20): from 0.3 mm a warning, from 3 mm a defect; what is not measured is said «not looked at», never «all
// right». A row says at which size: «a 10 mm: filo in vista 2,8 mm».

import "./texts";
import { getLanguage, t } from "../core/i18n";
import { DEFAULT_TEXT, layoutLettering, type TextSpec } from "../../lib/text";
import { FLAG, type DesignObject, type PlanData, type StitchDocument, type Thread, type Vec2 } from "../../types";
import { emptyDoc } from "../../store";
import type { FontEngine } from "./engine";
import { inkBounds } from "./glyphs";
import { glyphOf, type FontProject } from "./model";
import { CHARS } from "./charset";
import { scaleLimits } from "./checks";
import { fontFile, letteringFont, readFontFile } from "./nsdFont";
import { notOptimized } from "./noOptimize";
import { guideValue } from "./guides";
import { bare, inSight, OLTRE, shapeDistance, shapeOf, SPORGE, sticksOutAt, stretches, TOCCA, VISTA, type Rec } from "./uscita";

/** righe.py's FILE: the rows of letters looked at, each with the letters the font has. */
export const ROWS = ["ABCDEFG", "HIJKLMN", "OPQRSTU", "VWXYZ", "abcdefg", "hijklmn", "opqrstu", "vwxyz", "0123456789", "Marina", "perché così"];

export type ExitLevel = "defect" | "warning" | "unseen";
export interface ExitRow {
  level: ExitLevel;
  /** The letter the click opens (null: none). */
  ch: string | null;
  /** The size it was measured at, mm of the capital. */
  mm: number;
  text: string;
  /** Where, in the letter's own coordinates (baseline at y = 0): the red circle. */
  at: Vec2 | null;
}
export interface ExitReport {
  rows: ExitRow[];
  /** Letters looked at, and those with nothing to say. */
  letters: number;
  clean: number;
  /** The two sizes, mm. */
  sizes: number[];
  /** Stopped before the end. */
  stopped: boolean;
}

/** controllo.py's PICCOLO and GRANDE: mm of capital. */
const SMALL = 7, LARGE = 75;
const level = (mm: number): ExitLevel | null => (mm >= OLTRE ? "defect" : mm >= VISTA ? "warning" : null);
const comma = (v: string) => (getLanguage() === "it" ? v.replace(".", ",") : v);
const n1 = (v: number) => comma(v.toFixed(1));
const size = (v: number) => comma(String(Math.round(v * 10) / 10));

/** The engine's records as controllo.py reads the machine file. */
export function recordsOf(p: PlanData): Rec[] {
  const out: Rec[] = [];
  for (let i = 0; i < p.flags.length; i++) {
    const f = p.flags[i];
    out.push([f & FLAG.TRIM ? "TRIM" : f & FLAG.JUMP ? "JUMP" : f & FLAG.COLOR_CHANGE ? "COLOR_CHANGE" : f & FLAG.STOP ? "STOP" : f & FLAG.END ? "END" : "STITCH", p.coords[2 * i], p.coords[2 * i + 1]]);
  }
  return out;
}

/** The objects as a design of their own, in one thread (prova.py's cuci). */
function docOf(objs: DesignObject[], threads: Thread[]): StitchDocument {
  return { ...emptyDoc(), threads, hoop: { name: "p", width: 400, height: 400, shape: "rect" }, objects: objs } as StitchDocument;
}
const THREAD: Thread = { id: "filo", name: "filo", color: "#000000", brand: "", code: "", weight: 40 } as Thread;

interface Sewn {
  O: DesignObject[];
  rr: Rec[];
  copy: Rec[];
  /** Stitches of each object, from the plan. */
  stitches: number[];
}
async function sew(objs: DesignObject[], engine: FontEngine): Promise<Sewn> {
  const O = objs.map((o, i) => ({ ...o, id: `o${i}`, thread: "filo", visible: true, locked: false }));
  const plan = await engine.plan(docOf(O, [THREAD]));
  const T = O.map((_, k) => ({ ...THREAD, id: `f${k}`, name: String(k), color: `#${(k + 1).toString(16).padStart(6, "0")}` }));
  const copy = recordsOf(await engine.plan(docOf(O.map((o, k) => ({ ...o, thread: `f${k}` })), T)));
  const stitches = O.map(() => 0);
  for (let i = 0; i < plan.flags.length; i++) if (!(plan.flags[i] & FLAG.COMMANDS)) stitches[plan.objects[i]]++;
  return { O, rr: recordsOf(plan), copy, stitches };
}

/** The separate parts of a letter: columns (or, with none, every piece) apart by TOCCA or more. */
function parts(O: DesignObject[]): number {
  const col = O.filter((o) => o.stitch.type !== "running");
  const S = (col.length ? col : O).map(shapeOf);
  const up = S.map((_, i) => i);
  const root = (i: number): number => (up[i] === i ? i : (up[i] = root(up[i])));
  for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) if (root(i) !== root(j) && shapeDistance(S[i], S[j]) < TOCCA) up[root(i)] = root(j);
  return new Set(S.map((_, i) => root(i))).size;
}

/** The middle of an object's shape. */
function middle(o: DesignObject): Vec2 | null {
  const b = inkBounds([o]);
  return b ? [b.x + b.w / 2, b.y + b.h / 2] : null;
}

/** The letter an object of a lettering belongs to (righe.py's _lettera). */
export const letterOfObject = (o: DesignObject) => o.text?.glyph ?? (o.name ?? "").split(" · ").at(-1)!.split(" – ")[0];
/** Which letter of the text (the same letter twice is two). */
const placeOf = (o: DesignObject) => o.text?.letter ?? letterOfObject(o);

/** From the sewn letter back to the glyph: the same ink box. */
function backTo(f: FontProject, ch: string, objs: DesignObject[]): (p: Vec2 | null) => Vec2 | null {
  const g = inkBounds(glyphOf(f, ch).objects), s = inkBounds(objs);
  if (!g || !s || !s.w || !s.h) return () => null;
  const k = g.h / s.h;
  return (p) => (p ? [g.x + (p[0] - s.x) * k, g.y + (p[1] - s.y) * k] : null);
}

/** controllo.py's lettera, on the letter as the program sews it at `mm`. */
async function letterRows(f: FontProject, ch: string, objs: DesignObject[], mm: number, engine: FontEngine, cut: boolean): Promise<ExitRow[]> {
  const out: ExitRow[] = [];
  const back = backTo(f, ch, objs);
  const row = (lv: ExitLevel, key: string, v: Record<string, string | number>, at: Vec2 | null) => out.push({ level: lv, ch, mm, text: t(key, { ch, mm: size(mm), ...v }), at: back(at) });
  const s = await sew(objs, engine);
  const { O, rr } = s;
  // trims between columns that touch (not in the fonts that must cut, noOptimize: there every trim is wanted)
  if (!cut)
    for (let i = 0; i < O.length - 1; i++) {
      if (!O[i].trimAfter) continue;
      const a = O.slice(0, i + 1).filter((o) => o.stitch.type !== "running"), b = O.slice(i + 1).filter((o) => o.stitch.type !== "running");
      if (a.length && b.length && shapeDistance(a.flatMap(shapeOf), b.flatMap(shapeOf)) < TOCCA) row("warning", "k.exitCheck.trimTouching", { n: i + 1 }, middle(O[i]));
    }
  const trims = rr.filter((r) => r[0] === "TRIM").length, jumps = stretches(rr).filter((x) => x[2]).length, apart = parts(O);
  if (trims > apart) row("warning", "k.exitCheck.trims", { n: trims, m: apart }, null);
  if (jumps > apart - 1 && jumps !== trims - 1) row("warning", "k.exitCheck.jumps", { n: jumps, m: Math.max(0, apart - 1) }, null);
  const empty = s.stitches.flatMap((n, i) => (n ? [] : [i + 1]));
  if (empty.length) row("defect", "k.exitCheck.noStitches", { list: empty.join(", ") }, middle(O[empty[0] - 1]));
  else if (O.some((o) => o.stitch.type === "satin")) {
    const v = inSight(O, rr, s.copy);
    if (v.mm === Infinity) row("unseen", "k.exitCheck.sightUnseen", {}, null);
    else {
      const big = v.pieces.reduce((m, p) => (p[0] > m[0] ? p : m), [0, 0, 0, [0, 0]] as (typeof v.pieces)[number]);
      const lv = big[0] > OLTRE ? "defect" : v.mm >= VISTA ? "warning" : null;
      if (lv) row(lv, big[0] > OLTRE ? "k.exitCheck.sightPiece" : "k.exitCheck.sight", { v: n1(v.mm), p: n1(big[0]) }, big[0] ? big[3] : null);
      const lh = level(v.empty);
      if (lh) row(lh, "k.exitCheck.hole", { v: n1(v.empty) }, v.emptyAt ?? null);
    }
  }
  if (empty.length < O.length) {
    const [v, at] = sticksOutAt(O, rr);
    // no satin stitch read as one: not measured, never «all right»
    if (Number.isNaN(v)) row("unseen", "k.exitCheck.sticksOutUnseen", {}, null);
    else if (v >= SPORGE) row(v >= OLTRE ? "defect" : "warning", "k.exitCheck.sticksOut", { v: n1(v) }, at);
  }
  // not under 7 mm of capital nor in the shirt fonts: there the narrow satin is sparse on purpose (V107). controllo.py knows
  // those by name, from its list; here a font marked «Don't optimize» stands for them
  if (!empty.length && !cut && guideValue(f.guides, "capHeight") >= SMALL && O.every((o) => o.stitch.type === "satin" || o.stitch.type === "running"))
    for (const [i, k] of bare(O, rr)) row("defect", "k.exitCheck.bare", { n: i + 1, p: Math.round(k * 100) }, middle(O[i]));
  return out;
}

/** righe.py's prima: the letters whose detached sign (dot, accent) is sewn before the body without a trim before. */
async function signFirst(O: DesignObject[], engine: FontEngine): Promise<string[]> {
  const out: string[] = [];
  const trimsUpTo = async (m: number) => recordsOf(await engine.plan(docOf(O.slice(0, m).map((o, i) => ({ ...o, id: `o${i}` })), [THREAD]))).filter((r) => r[0] === "TRIM").length;
  for (let i = 0; i < O.length; ) {
    let j = i;
    while (j < O.length && placeOf(O[j]) === placeOf(O[i])) j++;
    if ([..."ijàèéìòóù"].includes(letterOfObject(O[i])) && i && !O[i - 1].trimAfter) {
      const F = O.slice(i, j).flatMap((o, k) => (o.stitch.type === "satin" ? [[i + k, inkBounds([o])!] as const] : []));
      if (F.length > 1) {
        const body = F.reduce((a, b) => (b[1].h > a[1].h ? b : a));
        const signs = F.filter(([, b]) => b.y + b.h < body[1].y).map(([k]) => k);
        const first = Math.min(...signs);
        if (signs.length && first < Math.min(...F.filter(([k]) => !signs.includes(k)).map(([k]) => k)) && !((await trimsUpTo(first + 1)) > (await trimsUpTo(first)))) out.push(letterOfObject(O[i]));
      }
    }
    i = j;
  }
  return out;
}

/** righe.py's _una: one row at one size. */
async function rowRows(f: FontProject, w: string, objs: DesignObject[], mm: number, engine: FontEngine): Promise<ExitRow[]> {
  if (objs.some((o) => o.stitch.type !== "satin" && o.stitch.type !== "running")) return [];
  const out: ExitRow[] = [];
  let s = await sew(objs, engine);
  // a passage so short it has no stitches: without it, it reads
  if (s.stitches.some((n) => !n)) s = await sew(s.O.filter((_, i) => s.stitches[i]), engine);
  const { O, rr } = s;
  const near = (p: Vec2): DesignObject => O.reduce((a, o) => {
    const m = middle(o), n = middle(a);
    return m && n && Math.hypot(m[0] - p[0], m[1] - p[1]) < Math.hypot(n[0] - p[0], n[1] - p[1]) ? o : a;
  });
  const inLetter = (o: DesignObject, p: Vec2 | null) => {
    const ch = letterOfObject(o);
    const own = O.filter((x) => placeOf(x) === placeOf(o));
    return { ch: glyphOf(f, ch).objects.length ? ch : null, at: backTo(f, ch, own)(p) };
  };
  const push = (lv: ExitLevel, key: string, v: Record<string, string>, o: DesignObject | null, p: Vec2 | null) => {
    const w0 = o ? inLetter(o, p) : { ch: null, at: null };
    out.push({ level: lv, ch: w0.ch, mm, text: t(key, { w, mm: size(mm), ...v }), at: w0.at });
  };
  if (O.some((o) => o.stitch.type === "satin")) {
    const v = inSight(O, rr, s.copy);
    if (v.mm === Infinity) {
      // it does not read all together: in halves, down to the letter alone (V107)
      const cuts = O.flatMap((o, i) => (i && placeOf(o) !== placeOf(O[i - 1]) ? [i] : []));
      if (cuts.length) {
        const m = cuts.reduce((a, b) => (Math.abs(b - O.length / 2) < Math.abs(a - O.length / 2) ? b : a));
        const all = [...(await rowRows(f, w, O.slice(0, m), mm, engine)), ...(await rowRows(f, w, O.slice(m), mm, engine))];
        return all.filter((r, i) => all.findIndex((x) => x.text === r.text) === i);
      }
      push("unseen", "k.exitCheck.row.sightUnseen", {}, null, null);
    }
    const x = v.pieces.filter((p) => p[0] > OLTRE).sort((a, b) => b[0] - a[0]);
    if (x.length) push("defect", "k.exitCheck.row.sight", { v: x.slice(0, 4).map((p) => n1(p[0])).join(", ") }, near(x[0][3]), x[0][3]);
  }
  const nb = bare(O, rr);
  if (nb.length) push("defect", "k.exitCheck.row.bare", { list: [...new Set(nb.map(([i]) => `«${letterOfObject(O[i])}»`))].sort().join(" ") }, O[nb[0][0]], middle(O[nb[0][0]]));
  const k = await signFirst(O, engine);
  if (k.length) push("warning", "k.exitCheck.row.sign", { list: k.map((c) => `«${c}»`).join(" ") }, O.find((o) => letterOfObject(o) === k[0]) ?? null, null);
  return out;
}

/**
 * The whole check. `step(done, total)` after each piece of work: false stops it (what was found stays). The letters
 * are laid out by the lettering with the passes registered (in the app the program's own).
 */
export async function exitCheck(f: FontProject, engine: FontEngine, step: (done: number, total: number) => boolean | Promise<boolean> = () => true): Promise<ExitReport> {
  const cap = guideValue(f.guides, "capHeight");
  const { min_scale, max_scale } = scaleLimits(f);
  const scales = [...new Set([min_scale, max_scale])].sort((a, b) => a - b);
  const sizes = scales.map((k) => cap * k);
  const done = CHARS.filter((ch) => glyphOf(f, ch).objects.length && [...ch].length === 1);
  const file = await fontFile(f, "nsd:uscita", 0, {});
  const font = letteringFont(readFontFile(file.bytes), "nsd:uscita");
  const lay = (content: string, mm: number) =>
    layoutLettering({ ...DEFAULT_TEXT, content, size: mm, align: "left", font: "nsd:uscita", group: "g", anchor: [0, 0], thread: "filo", borderThread: "filo" } as TextSpec, font);
  const cut = notOptimized(f);
  const has = new Set(done);
  // the rows: not under 7 mm of capital, nor from 75 mm up (initials, used one at a time: V107)
  const rowsToo = cap >= SMALL && cap * min_scale < LARGE;
  const rows = rowsToo ? ROWS.map((w) => [...w].filter((c) => has.has(c) || c === " ").join("").trim()).filter((w) => [...w].length > 1) : [];
  const total = done.length * sizes.length + rows.length * sizes.length;
  const out: ExitRow[] = [];
  // what is skipped is said, never left as «all right» (0 on #677)
  const unseen = (key: string, v: Record<string, string | number> = {}) => out.push({ level: "unseen", ch: null, mm: 0, text: t(key, v), at: null });
  if (cap < SMALL) unseen("k.exitCheck.skip.bareSmall", { mm: size(cap) });
  else if (cut) unseen("k.exitCheck.skip.bareCut");
  const filled = done.filter((ch) => glyphOf(f, ch).objects.some((o) => o.stitch.type !== "satin" && o.stitch.type !== "running"));
  if (!(cap < SMALL) && !cut && filled.length) unseen("k.exitCheck.skip.bareFill", { list: filled.join(" ") });
  if (!rowsToo) unseen(cap < SMALL ? "k.exitCheck.skip.rowsSmall" : "k.exitCheck.skip.rowsLarge", { mm: size(cap < SMALL ? cap : cap * min_scale) });
  const bad = new Set<string>();
  let n = 0, stopped = false;
  work: for (const mm of sizes) {
    for (const ch of done) {
      // a letter the lettering or the engine refuses: «not looked at» for it, and on with the others
      const r = await Promise.resolve()
        .then(() => lay(ch, mm))
        .then((objs) => letterRows(f, ch, objs, mm, engine, cut))
        .catch((e: unknown): ExitRow[] => [{ level: "unseen", ch, mm, text: t("k.exitCheck.letterUnseen", { ch, mm: size(mm), why: String((e as Error)?.message ?? e) }), at: null }]);
      out.push(...r);
      if (r.length) bad.add(ch);
      if (!(await step(++n, total))) {
        stopped = true;
        break work;
      }
    }
    for (const w of rows) {
      out.push(
        ...(await Promise.resolve()
          .then(() => lay(w, mm))
          .then((objs) => rowRows(f, w, objs, mm, engine))
          .catch((e: unknown): ExitRow[] => [{ level: "unseen", ch: null, mm, text: t("k.exitCheck.row.unseen", { w, mm: size(mm), why: String((e as Error)?.message ?? e) }), at: null }])),
      );
      if (!(await step(++n, total))) {
        stopped = true;
        break work;
      }
    }
  }
  const rank = { defect: 0, warning: 1, unseen: 2 };
  out.sort((a, b) => rank[a.level] - rank[b.level]);
  return { rows: out, letters: done.length, clean: done.filter((c) => !bad.has(c)).length, sizes, stopped };
}

/** The letters where «sticks out» is not measured: not all satin (controllo.py looks only at all-satin letters). */
export function notLookedAt(f: FontProject): string[] {
  return CHARS.filter((ch) => {
    const O = glyphOf(f, ch).objects;
    return O.length && O.some((o) => o.stitch.type !== "satin" && o.stitch.type !== "running");
  });
}
