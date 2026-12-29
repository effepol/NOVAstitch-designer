// Letterings as named commands (module 0 for module p, the human decision-maker 06/12): 0.text.add makes a new
// lettering, 0.text.set changes the text, font, height and spacings of one. One undo step each, the same
// lettering the panel makes (generateText, the text passes included). Laying letters out takes time (the
// font loads, the engine works), so these commands prepare their objects first and are run with
// runCommandAsync; the change itself is still one pure commit. availableFonts lists the fonts a lettering
// can use: the bundled ones, the downloads, the user's (the FONT folder, imported fonts).
// When module k's sewing «a rami» arrives, its fields of text.nova are added to 0.text.set there.

import { useStore, withObjectsAdded } from "../../store";
import { BUNDLED_OUTLINE, DEFAULT_FONT, embroideryFonts, importedFonts, loadFont, type FontEntry, type FontKind, type LoadedFont } from "../../lib/fonts";
import { uid } from "../../lib/geometry";
import { DEFAULT_TEXT, generateText, members, type TextSpec } from "../../lib/text";
import { carryOver } from "../../lib/textSettle";
import type { DesignObject, StitchDocument, Thread, Vec2 } from "../../types";
import { CommandError, registerCommand, type Command } from "./commands";
import { t } from "./i18n";
import { t as tFilum } from "../i18n/filum";

const fail = (code: string, key: string, vars: Record<string, string | number> = {}, field?: string): never => {
  throw new CommandError(code, t(key, vars), field);
};

/** How letters are made: the program's (the panel's), or a test's. */
export interface TextDeps {
  /** `before`: the lettering's objects before an edit (0.text.set), as the panel passes them (textOps). */
  generate(spec: TextSpec, before?: readonly DesignObject[]): Promise<DesignObject[]>;
  font(key: string): Promise<LoadedFont>;
}
const programDeps: TextDeps = { generate: generateText, font: loadFont };

/** The panel's ranges (Lettering.tsx). */
export const TEXT_LIMITS = {
  height: { min: 2, max: 200 },
  letterSpacing: { min: -10, max: 50 },
  wordSpacing: { min: -5, max: 20 },
  lineSpacing: { min: 0.6, max: 2.5 },
} as const;
type Limited = keyof typeof TEXT_LIMITS;
const UNIT: Record<Limited, string> = { height: " mm", letterSpacing: " mm", wordSpacing: " mm", lineSpacing: "×" };

function number(field: Limited, v: unknown): number {
  if (typeof v !== "number" || !Number.isFinite(v)) return fail("not_a_number", "core.limits.not_a_number", { field, value: String(v) }, field);
  const l = TEXT_LIMITS[field];
  if (v < l.min - 1e-9) fail("out_of_range", "core.limits.too_small", { field, value: `${v}${UNIT[field]}`, min: `${l.min}${UNIT[field]}` }, field);
  if (v > l.max + 1e-9) fail("out_of_range", "core.limits.too_big", { field, value: `${v}${UNIT[field]}`, max: `${l.max}${UNIT[field]}` }, field);
  return v as number;
}
function text(v: unknown): string {
  if (typeof v !== "string" || !v.trim()) fail("bad_params", "core.cmd.bad_params", { field: "text" }, "text");
  return v as string;
}
async function fontOf(deps: TextDeps, key: unknown): Promise<LoadedFont> {
  if (typeof key !== "string" || !key) return fail("bad_params", "core.cmd.bad_params", { field: "font" }, "font");
  try {
    return await deps.font(key);
  } catch {
    return fail("font_not_found", "core.text.font_not_found", { font: key }, "font");
  }
}

/** The threads a font's colours need, as withPalette does, without touching the store: new ones to add. */
function paletteOf(d: StitchDocument, spec: TextSpec, f: LoadedFont): { spec: TextSpec; add: Thread[] } {
  if (f.kind !== "embroidery" || f.colors.length < 2) return { spec: { ...spec, palette: undefined }, add: [] };
  if (spec.palette && spec.palette.length >= f.colors.length) return { spec, add: [] };
  const add: Thread[] = [];
  const palette = f.colors.map((c, i) => {
    if (spec.palette?.[i]) return spec.palette[i];
    if (!/^#[0-9a-f]{6}$/i.test(c)) return spec.thread;
    const hit = [...d.threads, ...add].find((th) => th.color.toLowerCase() === c.toLowerCase());
    if (hit) return hit.id;
    const th: Thread = { id: uid("t"), name: `${f.name} ${i + 1}`, color: c, brand: "", code: "" };
    add.push(th);
    return th.id;
  });
  return { spec: { ...spec, palette }, add };
}

const withThreads = (d: StitchDocument, add: Thread[]): StitchDocument => {
  const missing = add.filter((th) => !d.threads.some((x) => x.id === th.id));
  return missing.length ? { ...d, threads: [...d.threads, ...missing] } : d;
};

async function lettersOf(deps: TextDeps, spec: TextSpec, font: string, before?: readonly DesignObject[]): Promise<DesignObject[]> {
  const objs = await deps.generate(spec, before);
  if (!objs.length) fail("no_letters", "core.text.no_letters", { font }, "text");
  return objs;
}

// ---------------------------------------------------------------------------
// 0.text.add

export interface TextAddParams {
  text: string;
  /** A font key of availableFonts; the program's default font when missing. */
  font?: string;
  /** Cap height, mm. */
  height: number;
  /** The middle of the first line's baseline, mm. */
  position: Vec2;
  /** A thread of the design; the first thread when missing (a new navy one in an empty design). */
  thread?: string;
}
interface Prepared {
  next: DesignObject[];
  add: Thread[];
  /** 0.text.set: the lettering it was prepared from. */
  from?: DesignObject[];
}

const isPoint = (v: unknown): v is Vec2 => Array.isArray(v) && v.length === 2 && v.every((n) => typeof n === "number" && Number.isFinite(n));

async function prepareAdd(deps: TextDeps, d: StitchDocument, p: TextAddParams): Promise<Prepared> {
  const content = text(p?.text);
  const size = number("height", p.height);
  if (!isPoint(p.position)) fail("bad_params", "core.cmd.bad_params", { field: "position" }, "position");
  const add: Thread[] = [];
  let thread = p.thread;
  if (thread !== undefined) {
    if (!d.threads.some((th) => th.id === thread)) fail("thread_not_found", "core.cmd.thread_not_found", { id: String(thread) }, "thread");
  } else if (d.threads[0]) thread = d.threads[0].id;
  else {
    const th: Thread = { id: uid("t"), name: tFilum("filum.pannelli.navy"), color: "#1f2a56", brand: "", code: "" };
    add.push(th);
    thread = th.id;
  }
  const key = p.font ?? DEFAULT_FONT;
  const f = await fontOf(deps, key);
  const spec: TextSpec = { ...DEFAULT_TEXT, font: key, content, size, group: uid("txt"), anchor: [p.position[0], p.position[1]], rotation: 0, arc: 0, letterSpacing: 0, thread: thread!, borderThread: thread! };
  const pal = paletteOf({ ...d, threads: [...d.threads, ...add] }, spec, f);
  return { next: await lettersOf(deps, pal.spec, key), add: [...add, ...pal.add] };
}

// ---------------------------------------------------------------------------
// 0.text.set

export interface TextSetParams {
  /** The lettering: its group (text.group of its letters). */
  group: string;
  text?: string;
  font?: string;
  height?: number;
  letterSpacing?: number;
  wordSpacing?: number;
  lineSpacing?: number;
}
const SET_FIELDS = ["text", "font", "height", "letterSpacing", "wordSpacing", "lineSpacing"] as const;

async function prepareSet(deps: TextDeps, d: StitchDocument, p: TextSetParams): Promise<Prepared | null> {
  const group = p?.group;
  const old = typeof group === "string" ? members(d.objects, group) : [];
  if (!old.length) fail("not_found", "core.text.not_found", { id: String(group) }, "group");
  const locked = old.find((o) => o.locked);
  if (locked) fail("locked", "core.cmd.locked", { name: locked.name }, "group");
  if (!SET_FIELDS.some((k) => p[k] !== undefined)) fail("bad_params", "core.cmd.bad_params", { field: SET_FIELDS.join(", ") });
  const cur = old[0].text!;
  const patch: Partial<TextSpec> = {};
  if (p.text !== undefined) patch.content = text(p.text);
  if (p.height !== undefined) patch.size = number("height", p.height);
  for (const k of ["letterSpacing", "wordSpacing", "lineSpacing"] as const) if (p[k] !== undefined) patch[k] = number(k, p[k]);
  if (p.font !== undefined) patch.font = p.font;
  const f = await fontOf(deps, p.font ?? cur.font);
  // the values the lettering has: nothing to do, no undo step
  if ((Object.keys(patch) as (keyof TextSpec)[]).every((k) => patch[k] === (cur[k] ?? (k === "wordSpacing" ? 0 : undefined)))) return null;
  let spec: TextSpec = { ...cur, ...patch, role: undefined, colorIndex: undefined };
  // another font has other colours
  if (patch.font && patch.font !== cur.font) spec.palette = undefined;
  const pal = paletteOf(d, spec, f);
  spec = pal.spec;
  const [objs, base] = await Promise.all([lettersOf(deps, spec, spec.font, old), deps.generate({ ...cur, role: undefined, colorIndex: undefined }).catch(() => null)]);
  // the lettering as it was goes with the new spec (before), as in the panel: the text passes make what was
  // set by hand follow the letters (module k: the starts and ends by hand), in the new objects' spec.
  // What was set on the old letters (commands, lock, ids for clones…) stays, as in the panel
  return { next: carryOver(old, base, objs), add: pal.add, from: old };
}

function applySet(d: StitchDocument, p: TextSetParams, prep: Prepared | null): StitchDocument {
  if (!prep) return d;
  const now = members(d.objects, p.group);
  // changed while the letters were made (moved, undone, deleted): refused, nothing changes
  if (now.length !== prep.from!.length || now.some((o, i) => o !== prep.from![i])) fail("changed", "core.text.changed", {}, "group");
  const at = d.objects.findIndex((o) => o.text?.group === p.group);
  const rest = d.objects.filter((o) => o.text?.group !== p.group);
  return withThreads({ ...d, objects: [...rest.slice(0, at), ...prep.next, ...rest.slice(at)] }, prep.add);
}

export function textCommands(deps: TextDeps = programDeps): Command<never>[] {
  const add: Command<TextAddParams> = {
    id: "0.text.add",
    label: { it: "Nuova scritta", en: "New lettering" },
    prepare: (d, p) => prepareAdd(deps, d, p),
    apply: (d, _p, prep) => {
      const r = prep as Prepared;
      return withObjectsAdded(withThreads(d, r.add), r.next);
    },
  };
  const set: Command<TextSetParams> = {
    id: "0.text.set",
    label: { it: "Cambia scritta", en: "Change lettering" },
    prepare: (d, p) => prepareSet(deps, d, p),
    apply: (d, p, prep) => applySet(d, p, prep as Prepared | null),
  };
  return [add, set] as unknown as Command<never>[];
}

export function installTextCommands(deps: TextDeps = programDeps): () => void {
  const offs = textCommands(deps).map((c) => registerCommand(c));
  return () => offs.forEach((f) => f());
}

// ---------------------------------------------------------------------------
// The fonts a lettering can use

export interface AvailableFont {
  /** What 0.text.add and 0.text.set take as font. */
  key: string;
  name: string;
  kind: FontKind;
  /** bundled: in the program; download: Preferences ▸ Downloads; user: the FONT folder and imported fonts. */
  from: "bundled" | "download" | "user";
  /** false: a download not installed yet. */
  usable: boolean;
}

export interface FontLists {
  embroidery(): Promise<FontEntry[]>;
  imported(): Promise<FontEntry[]>;
}
const programLists: FontLists = { embroidery: embroideryFonts, imported: importedFonts };

/** Bundled, downloads and the user's fonts; a list that cannot be read is left out (the others stay). */
export async function availableFonts(lists: FontLists = programLists): Promise<AvailableFont[]> {
  const read = (f: () => Promise<FontEntry[]>) => f().catch((e) => (console.warn("nova: a font list could not be read", e), [] as FontEntry[]));
  const [emb, mine] = await Promise.all([read(lists.embroidery), read(lists.imported)]);
  const row = (f: FontEntry, from: AvailableFont["from"], usable = true): AvailableFont => ({ key: f.key, name: f.name, kind: f.kind, from, usable });
  return [
    ...emb.map((f) => (f.source === "download" ? row(f, "download", !!f.installed) : row(f, "bundled"))),
    ...BUNDLED_OUTLINE.map((f) => row(f, "bundled")),
    // NOVAstitch (module q, data, Architect, B205): the font files that come with the program are its own
    ...mine.map((f) => row(f, f.source === "bundled" ? "bundled" : "user")),
  ];
}

/** The lettering of `group` as it is now (for whoever asks before 0.text.set). */
export const letteringOf = (group: string): TextSpec | null => members(useStore.getState().doc.objects, group)[0]?.text ?? null;
