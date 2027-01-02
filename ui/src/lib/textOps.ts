// Store-level operations for parametric lettering.

import { textOpening } from "../nova/core/textOpening"; // NOVAstitch (module q, data, Architect, rev 3056)
import { lettersAsBefore, lettersNotJoined } from "../nova/core/textPasses";
import { awake } from "../nova/core/trimOver"; // NOVAstitch
import { withRunning } from "../nova/core/running"; // NOVAstitch (module q, data, Architect, B69)
import { t } from "../nova/i18n/filum";
import { activeThreadOf, planObjects, useStore } from "../store";
import type { DesignObject, StitchDocument, Vec2 } from "../types";
import { DEFAULT_FONT, fontLabel, loadFont } from "./fonts";
import { uid } from "./geometry";
import { flattenSubPath } from "./bezier";
import { DEFAULT_TEXT, generateText, members, type TextSpec } from "./text";
import { keepVariety } from "../nova/varieties/lettering"; // NOVAstitch
import { batchFileName, fontSampleText } from "./letteringTools";
import { carryOver, historyJump, apartFrom } from "./textSettle";
import type { ZipEntry } from "./zip";
import { engine } from "../engine/client";
import { safeSetItem } from "./storage";
// NOVAstitch (module q, data, Architect, B69): while a lettering is edited only its shapes are shown
import { blankDraft, currentDrafts, onDrafts, readWriting, writeWriting, draftOf, dropDraft, settleDraft, showDraft, stitchesReady, WRITE_LIMIT, WRITE_PAUSE } from "../nova/core/writing";
import { modulesReady } from "../nova/core/modules";
import { setFinisher } from "../nova/core/pendingWork";
import { meetingSwaps, finishMeetings, meeting, meetLater, setWriter } from "../nova/core/meeting"; // NOVAstitch (module q, data, Architect, B124)
import { warnMissing } from "../nova/core/missingChars"; // NOVAstitch (module w, B69)

const LAST_KEY = "filum.textDefaults";

/** Last used font / size / style become the defaults for new text. */
function defaults(): Partial<TextSpec> {
  try {
    return JSON.parse(localStorage.getItem(LAST_KEY) ?? "{}");
  } catch {
    return {};
  }
}
function remember(s: TextSpec) {
  // per-lettering layout (spacing, arc, rotation) is not carried over to new text
  const { font, size, style, borderWidth, lineSpacing, align, fillAngle } = s;
  safeSetItem(LAST_KEY, JSON.stringify({ font, size, style, borderWidth, lineSpacing, align, fillAngle }));
}

/** The lettering group of the current selection (all selected objects in one group). */
export function selectedTextGroup(): string | null {
  const s = useStore.getState();
  if (!s.selection.length) return null;
  const objs = s.doc.objects.filter((o) => s.selection.includes(o.id));
  const g = objs[0]?.text?.group;
  return g && objs.every((o) => o.text?.group === g) ? g : null;
}

export function textSpec(group: string): TextSpec | null {
  return useStore.getState().doc.objects.find((o) => o.text?.group === group)?.text ?? null;
}

/** NOVAstitch (module q, B69): a lettering as it is being edited: what the panels and the handles show. */
export const shownSpec = (group: string): TextSpec | null => draftOf(group)?.spec ?? textSpec(group);

export function selectGroup(group: string) {
  const s = useStore.getState();
  s.select(members(s.doc.objects, group).map((o) => o.id));
}

/**
 * Multi-colour embroidery fonts keep their own colours by default: one thread
 * per font colour (reused when the design already has that colour).
 */
async function withPalette(spec: TextSpec): Promise<TextSpec> {
  const f = await loadFont(spec.font);
  if (f.kind !== "embroidery" || f.colors.length < 2) return { ...spec, palette: undefined };
  if (spec.palette && spec.palette.length >= f.colors.length) return spec;
  const s = useStore.getState();
  const palette = f.colors.map((c, i) =>
    spec.palette?.[i] ?? (/^#[0-9a-f]{6}$/i.test(c) ? s.ensureThread(c, `${f.name} ${i + 1}`) : spec.thread),
  );
  return { ...spec, palette };
}

/** NOVAstitch (module w, B48, B49): the font last used, if the program still has it; otherwise the starting font (Base). */
async function rememberedFont(key: string | undefined): Promise<string> {
  if (!key || key === DEFAULT_FONT) return DEFAULT_FONT;
  try {
    await loadFont(key);
    return key;
  } catch {
    return DEFAULT_FONT;
  }
}

/** New lettering at `p` with the last used settings (and `patch`); returns its group. */
export async function createTextAt(p: Vec2, content = t("filum.pannelli.text"), patch: Partial<TextSpec> = {}): Promise<string> {
  const s = useStore.getState();
  let thread = activeThreadOf(s) ?? s.doc.threads[0]?.id;
  if (!thread) thread = s.ensureThread("#1f2a56", t("filum.pannelli.navy"));
  const d = defaults();
  const spec: TextSpec = {
    ...DEFAULT_TEXT,
    ...d,
    letterSpacing: 0,
    font: patch.font ?? (await rememberedFont(d.font)),
    content,
    group: uid("txt"),
    anchor: p,
    rotation: 0,
    arc: 0,
    thread,
    borderThread: thread,
    ...patch,
  };
  // NOVAstitch (module q, B69): its shapes at once, and whoever needs the design waits for it
  const { group } = spec;
  void showDraft(group, spec);
  busy.add(group);
  const made = makeText(spec, content);
  running.set(group, made.then(() => true, () => false));
  try {
    await made;
    settleDraft(group);
  } catch (e) {
    dropDraft(group);
    throw e;
  } finally {
    running.delete(group);
    busy.delete(group);
  }
  return group;
}

/** NOVAstitch (module q, data, Architect, B124): the lettering as its font sews it, at once: where its letters meet best comes
 *  after (nova/core/meeting.ts). */
function quickText(spec: TextSpec, before?: readonly DesignObject[]): Promise<DesignObject[]> {
  const quick = { ...spec };
  lettersNotJoined.add(quick);
  return generateText(quick, before);
}

async function makeText(spec: TextSpec, content: string): Promise<void> {
  const started = epoch;
  let objs = await quickText(await withPalette(spec));
  let used = spec; // NOVAstitch (module w, B69)
  if (!objs.length && spec.font !== DEFAULT_FONT) {
    // the remembered font has no glyphs for this text (e.g. a Hebrew-only font)
    useStore.getState().toast(t("filum.messaggi.v1_has_no_letters_for", { v1: fontLabel(spec.font), content, v3: fontLabel(DEFAULT_FONT) }));
    objs = await quickText(await withPalette((used = { ...spec, font: DEFAULT_FONT, palette: undefined })));
  }
  if (started !== epoch) return;
  useStore.getState().addObjects(objs);
  // NOVAstitch (module w, B69): the characters its font has no letter for, said once
  if (objs.length) void warnMissing(used);
  meetLater(spec.group, objs);
  useStore.getState().select(objs.map((o) => o.id));
}

/** Is a lettering locked (any of its letters)? Locked letterings are not regenerated. */
export function textLocked(group: string): boolean {
  return members(useStore.getState().doc.objects, group).some((o) => o.locked);
}

let lockToastAt = 0;
/** Tell that a lettering is locked (once in a while: sliders and typing ask many times). */
export function lockedToast() {
  const now = Date.now();
  if (now - lockToastAt < 2000) return;
  lockToastAt = now;
  useStore.getState().toast(t("filum.messaggi.the_lettering_is_locked_unlock"), "error");
}

/** NOVAstitch: JSON with every object's keys sorted, nested ones too (text.nova) — a replacer list would
 *  also filter the nested keys, so two specs differing only in nova had the same key. */
function sortedJson(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map((x) => (x === undefined ? "null" : sortedJson(x))).join(",")}]`;
  if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    return `{${Object.keys(o)
      .filter((k) => o[k] !== undefined)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${sortedJson(o[k])}`)
      .join(",")}}`;
  }
  return JSON.stringify(v) ?? "null";
}

/** A spec as a key (the per-letter fields left out). */
export function specKey(spec: TextSpec): string {
  const rest: Record<string, unknown> = { ...spec };
  delete rest.role;
  delete rest.colorIndex;
  delete rest.fontFill;
  // NOVAstitch: per letter too (lettering «a rami»)
  delete rest.letter;
  delete rest.glyph;
  return sortedJson(rest);
}

/** The last layout of each lettering, by its spec: what the font gave its letters (see carryOver). */
const lastLayout = new Map<string, { key: string; objs: DesignObject[] }>();

/** A lettering's current spec laid out again (null if its font can't be loaded). */
async function layoutOf(group: string, spec: TextSpec): Promise<DesignObject[] | null> {
  const key = specKey(spec);
  const hit = lastLayout.get(group);
  if (hit?.key === key) return hit.objs;
  try {
    const objs = await generateText({ ...spec, role: undefined, colorIndex: undefined });
    lastLayout.set(group, { key, objs });
    return objs;
  } catch {
    return null;
  }
}

/**
 * NOVAstitch (module 0, B152): what the layout gave the letters of the design. A lettering saved before the author's way was
 * looked for has its letters sewn as they were then: compared with today's, their starts and ends would pass for the
 * person's own. The layout nearest to what is there is the one it was made with.
 */
async function madeWith(old: DesignObject[], base: DesignObject[] | null, spec: TextSpec): Promise<DesignObject[] | null> {
  const off = base ? apartFrom(old, base) : 0;
  if (!base || !off || old[0].text?.letter === undefined) return base;
  const { letter: _l, glyph: _g, ...rest } = spec;
  void _l, void _g;
  // NOVAstitch (module q, data, Architect, B124): the same for one saved before its letters met at any point of their columns
  let [near, least] = [base, off];
  for (const made of [lettersNotJoined, lettersAsBefore]) {
    const as = { ...rest, role: undefined, colorIndex: undefined } as TextSpec;
    made.add(as);
    try {
      const before = await generateText(as);
      const d = apartFrom(old, before);
      if (d < least) [near, least] = [before, d];
    } catch {
      // the layout found so far
    }
    if (!least) break;
  }
  return near;
}

interface Edit {
  patch: Partial<TextSpec>;
  live: boolean;
  /** More changes in the same undo step (applied after the lettering's). */
  also?: (d: StitchDocument) => StitchDocument;
  done: ((applied: boolean) => void)[];
}
/** Edits waiting while one of the same lettering is generated: merged into one. */
const waiting = new Map<string, Edit>();
const busy = new Set<string>();
/** NOVAstitch (module q, B69): the pause of each lettering being edited. */
const pauses = new Map<string, ReturnType<typeof setTimeout>>();
/** One more each time the edits are given up: what is still being generated then is thrown away. */
let epoch = 0;
/** Waited for in vain (finishWriting); false again with a new edit, or when it ends after all. */
let hung = false;
/** What is being generated, by lettering. */
const running = new Map<string, Promise<boolean>>();

/**
 * Regenerate a lettering with a changed spec. `live` updates without adding
 * an undo step (call `useStore.getState().checkpoint()` once before a live
 * edit session). Edits of one lettering run one after the other: edits made
 * while one is generated (a font loading) are merged into one, which starts
 * from the lettering as it is then. A lettering edited meanwhile (moved
 * while the font loaded) gets the edit again on top of that; one deleted,
 * undone or replaced by another design drops it (with a toast). Locked
 * letterings are refused. Resolves to whether the edit was applied.
 * NOVAstitch (module q, B69): meanwhile the design does not change: the shapes of the letters are shown
 * (nova/core/writing.ts), and the lettering is generated after a pause without edits, or at finishWriting().
 */
export function updateText(group: string, patch: Partial<TextSpec>, live = false): Promise<boolean> {
  return queueEdit(group, patch, live);
}

function queueEdit(group: string, patch: Partial<TextSpec>, live: boolean, also?: Edit["also"], now = false): Promise<boolean> {
  if (textLocked(group)) {
    lockedToast();
    return Promise.resolve(false);
  }
  // NOVAstitch (module q, B71): the one being generated never ends: given up, this edit takes on what it had
  if (hung && busy.has(group)) {
    patch = { ...draftOf(group)?.spec, ...(patch.font && !patch.palette ? { palette: undefined } : {}), ...patch };
    dropWriting();
  }
  hung = false;
  return new Promise((resolve) => {
    const w = waiting.get(group);
    if (w) {
      w.patch = { ...w.patch, ...patch };
      w.live = w.live && live;
      if (also) {
        const prev = w.also;
        w.also = prev ? (d) => also(prev(d)) : also;
      }
      w.done.push(resolve);
    } else waiting.set(group, { patch, live, also, done: [resolve] });
    const cur = draftOf(group)?.spec ?? textSpec(group);
    if (cur) {
      const spec = { ...cur, ...patch };
      if (patch.font && patch.font !== cur.font && !patch.palette) spec.palette = undefined;
      void showDraft(group, spec);
    }
    clearTimeout(pauses.get(group));
    if (now) start(group);
    else pauses.set(group, setTimeout(() => start(group), WRITE_PAUSE));
  });
}

/** The pause is over: the lettering is generated (when one is being generated, that one's loop takes the edit). */
function start(group: string) {
  clearTimeout(pauses.get(group));
  pauses.delete(group);
  if (!busy.has(group)) void drain(group);
}

/**
 * NOVAstitch (module q, B68): the letterings being edited go into the design now, whole, with the last key; for whoever
 * needs the design as written. At once when there is none. False: one could not be made, or not in time (`failed`: its
 * text); the edit then stays, waiting.
 */
export async function finishWriting(limit = WRITE_LIMIT): Promise<{ ok: true } | { ok: false; failed: string }> {
  // told already: not waited for once more
  if (hung) limit = 0;
  for (const end = Date.now() + limit; waiting.size || busy.size; ) {
    const groups = [...new Set([...waiting.keys(), ...busy])];
    const text = draftOf(groups[0])?.spec.content ?? textSpec(groups[0])?.content ?? "";
    const all = Promise.all(
      groups.map((g) => {
        const w = waiting.get(g);
        const done = w ? new Promise<boolean>((resolve) => w.done.push(resolve)) : (running.get(g) ?? Promise.resolve(true));
        start(g);
        return done;
      }),
    );
    let timer: ReturnType<typeof setTimeout> | undefined;
    const late = new Promise<null>((resolve) => (timer = setTimeout(() => resolve(null), Math.max(0, end - Date.now()))));
    const got = await Promise.race([all, late]);
    clearTimeout(timer);
    if (!got) hung = true;
    if (!got || got.includes(false)) return { ok: false, failed: text };
  }
  return { ok: true };
}

async function drain(group: string) {
  // given up meanwhile (dropWriting): what comes after is not this one's
  const started = epoch;
  busy.add(group);
  try {
    // an edit made meanwhile has its own pause
    for (let e = waiting.get(group); e && !pauses.has(group); e = waiting.get(group)) {
      waiting.delete(group);
      let ok = false;
      const mine = e;
      running.set(group, new Promise((resolve) => mine.done.push(resolve)));
      try {
        const r = await applyEdit(group, e);
        if (started !== epoch) {
          for (const f of e.done) f(false);
          return;
        }
        if (r === "later") continue;
        ok = r;
      } catch (err) {
        useStore.getState().toast(t("filum.messaggi.lettering_message", { message: (err as Error).message }), "error");
      }
      if (ok) settleDraft(group);
      else if (!waiting.has(group)) {
        dropDraft(group);
        saveWriting();
      }
      for (const f of e.done) f(ok);
    }
  } finally {
    if (started === epoch) {
      hung = false;
      running.delete(group);
      busy.delete(group);
    }
  }
}

/** How often an edit is laid out again because its lettering kept changing meanwhile. */
const REBASES = 5;

function droppedToast(why = t("filum.messaggi.lettering_gone_while_loading")) {
  useStore.getState().toast(t("filum.messaggi.a_lettering_change_was_left", { why }), "info");
}

async function applyEdit(group: string, edit: Edit): Promise<boolean | "later"> {
  // undo, redo or another design while the letters are generated
  let jumped = false;
  const stop = useStore.subscribe((next, prev) => {
    // NOVAstitch (module q, data, Architect, rev 3056): the letters that meet, put in every step, are no jump: the edit goes on top
    if (!jumped && !meetingSwaps() && historyJump(prev, next)) jumped = true;
  });
  try {
    for (let round = 0; ; round++) {
      jumped = false;
      const r = await layoutEdit(group, edit, round > 0, () => jumped);
      // the lettering changed meanwhile by an edit (moved, nudged, recoloured):
      // the patch again on the lettering as it is now, so that edit stays
      if (r !== "rebase") return r;
      if (round >= REBASES) {
        droppedToast(t("filum.messaggi.lettering_kept_changing"));
        return false;
      }
    }
  } finally {
    stop();
  }
}

async function layoutEdit(group: string, edit: Edit, again: boolean, jumped: () => boolean): Promise<boolean | "rebase" | "later"> {
  const { patch, live, also } = edit;
  const started = epoch;
  const before = members(useStore.getState().doc.objects, group);
  if (!before.length) {
    // gone while an earlier round generated
    if (again) droppedToast();
    return false;
  }
  if (before.some((o) => o.locked)) {
    lockedToast();
    return false;
  }
  // the spec as it is now (earlier edits applied)
  const cur = before[0].text!;
  // NOVAstitch: once edited, the lettering's own length for a trim holds again (core/trimOver.ts)
  let spec: TextSpec = awake({ ...cur, ...patch, role: undefined, colorIndex: undefined });
  // another font has other colours
  if (patch.font && patch.font !== cur.font && !patch.palette) spec.palette = undefined;
  let objs: DesignObject[];
  let base: DesignObject[] | null;
  try {
    spec = await withPalette(spec);
    // NOVAstitch: the lettering as it was goes to the modules' passes (textPasses.ts)
    [objs, base] = await Promise.all([quickText(spec, before), layoutOf(group, cur)]);
    base = await madeWith(before, base, cur);
  } catch (e) {
    useStore.getState().toast(t("filum.messaggi.lettering_message", { message: (e as Error).message }), "error");
    return false;
  }
  const s = useStore.getState();
  const old = members(s.doc.objects, group);
  if (old.length !== before.length || old.some((o, i) => o !== before[i])) {
    // deleted, undone or another design: the edit no longer applies
    if (!old.length || jumped()) {
      droppedToast();
      return false;
    }
    return "rebase";
  }
  if (started !== epoch) return false;
  // NOVAstitch (module q, B69): written on meanwhile: this one never enters the design, the next has it all
  const w = waiting.get(group);
  if (w) {
    w.patch = { ...patch, ...w.patch };
    w.live = w.live && live;
    if (also) {
      const next = w.also;
      w.also = next ? (d) => next(also(d)) : also;
    }
    w.done.unshift(...edit.done);
    return "later";
  }
  if (!objs.length) {
    // nothing to stitch (font lacks these letters): keep the current lettering
    if (spec.content.trim() && !live) s.toast(t("filum.messaggi.v1_has_no_letters_for_2", { v1: fontLabel(spec.font) }), "error");
    return false;
  }
  lastLayout.set(group, { key: specKey(spec), objs });
  // what was set on the old letters (group, commands, lock, ids for clones …) stays
  const next = carryOver(old, base, objs);
  const wasSelected = old.some((o) => s.selection.includes(o.id));
  const apply = (d: StitchDocument) => {
    const at = d.objects.findIndex((o) => o.text?.group === group);
    const rest = d.objects.filter((o) => o.text?.group !== group);
    const out = { ...d, objects: [...rest.slice(0, at), ...next, ...rest.slice(at)] };
    return also ? also(out) : out;
  };
  const put = () => (live ? s.liveUpdate(apply) : s.commit(apply));
  // NOVAstitch (module q, B69): another text or font: a new letter with the id of an old one is not that letter edited by
  // hand (nova.edited, core/edited.ts): the same design however fast it was written
  if (spec.content !== cur.content || spec.font !== cur.font) withRunning({ id: "0.text.write", system: true }, put);
  else put();
  if (wasSelected) useStore.getState().select(next.map((o) => o.id));
  meetLater(group, objs);
  remember(spec);
  // NOVAstitch (module w, B69): another text or font: the characters it has no letter for, said once
  if (spec.content !== cur.content || spec.font !== cur.font) void warnMissing(spec);
  return true;
}

/**
 * Add a lettering object (e.g. text of an imported file): `anchor`
 * is the centre of the baseline, `size` the cap height (mm).
 */
export async function createLettering(content: string, anchor: Vec2, size: number, thread: string, font?: string): Promise<DesignObject[]> {
  const d = defaults();
  const spec: TextSpec = {
    ...DEFAULT_TEXT,
    ...d,
    font: font ?? (await rememberedFont(d.font)),
    content,
    size: Math.max(3, Math.round(size * 10) / 10),
    align: "center",
    letterSpacing: 0,
    group: uid("txt"),
    anchor,
    rotation: 0,
    arc: 0,
    thread,
    borderThread: thread,
  };
  let objs = await generateText(await withPalette(spec));
  if (!objs.length && spec.font !== DEFAULT_FONT) objs = await generateText(await withPalette({ ...spec, font: DEFAULT_FONT, palette: undefined }));
  return objs;
}

/**
 * Lettering along a path: the selected lettering follows the selected line
 * (Ink/Stitch "Lettering along path"). The line becomes the lettering's
 * guide and is no longer stitched itself.
 */
export async function textOnPath(): Promise<string | null> {
  const s = useStore.getState();
  const sel = s.doc.objects.filter((o) => s.selection.includes(o.id));
  const group = sel.find((o) => o.text)?.text?.group;
  const line = sel.find((o) => !o.text && o.paths.some((sp) => sp.nodes.length >= 2));
  if (!group || !line) return t("filum.messaggi.select_lettering_and_line");
  const sp = line.paths.find((p) => p.nodes.length >= 2)!;
  const path = flattenSubPath(sp, 0.1);
  // one undo step, once the lettering is on the line: the line goes with it
  await queueEdit(group, { path, pathAlign: textSpec(group)?.pathAlign ?? "center" }, false, (d) => ({ ...d, objects: d.objects.filter((o) => o.id !== line.id) }), true);
  return null;
}

/** Regenerate every lettering that uses a font (after its font info changed). */
export async function refreshLetterings(fontKey: string): Promise<number> {
  // locked letterings stay as they are
  const groups = [...new Set(useStore.getState().doc.objects.filter((o) => o.text?.font === fontKey).map((o) => o.text!.group))].filter((g) => !textLocked(g));
  let n = 0;
  for (const g of groups) if (await queueEdit(g, {}, false, undefined, true)) n++;
  return n;
}

/**
 * A sample sheet of a font (Ink/Stitch's Font Sampling): every glyph as one
 * editable lettering, lines broken at `maxWidth` mm, placed at the top of
 * the hoop. Returns the lettering's group, or null if the font has no glyphs.
 */
export async function insertFontSample(fontKey: string, opts: { size: number; maxWidth: number; variant?: string }): Promise<string | null> {
  const font = await loadFont(fontKey);
  if (font.kind !== "embroidery") return null;
  const variant = opts.variant && font.variants.includes(opts.variant) ? opts.variant : font.variant;
  const content = await fontSampleText(font, opts.size, opts.maxWidth, variant);
  if (!content) return null;
  const s = useStore.getState();
  const x = Math.max(5, (s.doc.hoop.width - opts.maxWidth) / 2);
  return createTextAt([x, 5 + opts.size], content, { font: fontKey, size: opts.size, align: "left", ...(variant !== font.variant ? { variant } : {}) });
}

/**
 * Batch lettering (Ink/Stitch's batch_lettering.py): the lettering `group`
 * as the template — font, size, spacing, alignment, colours, a path it runs
 * along — filled in with each text; the rest of the design is kept. Every
 * text is exported in every format; returns the files for a ZIP.
 */
export async function batchLettering(
  group: string,
  texts: { index: number; text: string }[],
  formats: string[],
  progress?: (done: number, total: number) => void,
): Promise<{ files: ZipEntry[]; failed: string[] }> {
  const spec = textSpec(group);
  if (!spec) throw new Error(t("filum.messaggi.no_lettering_selected"));
  const doc = useStore.getState().doc;
  const at = doc.objects.findIndex((o) => o.text?.group === group);
  const rest = doc.objects.filter((o) => o.text?.group !== group);
  const files: ZipEntry[] = [];
  const failed: string[] = [];
  for (let i = 0; i < texts.length; i++) {
    const { index, text } = texts[i];
    progress?.(i, texts.length);
    try {
      // NOVAstitch (module q, data, Architect, rev 2791): with the lettering's variety
      const objs = keepVariety(members(doc.objects, group), await generateText({ ...spec, content: text, role: undefined, colorIndex: undefined }));
      if (!objs.length) throw new Error("no letters");
      const one = { ...doc, name: text.split("\n")[0], objects: [...rest.slice(0, at), ...objs, ...rest.slice(at)] };
      for (const fmt of formats) files.push({ name: batchFileName(index, text, fmt), bytes: await engine.export(one, fmt) });
    } catch (e) {
      failed.push(`${text.split("\n")[0]}: ${(e as Error).message}`);
    }
  }
  progress?.(texts.length, texts.length);
  return { files, failed };
}

/** NOVAstitch (module q, data, Architect, rev 3056): the field was left before its lettering was there: what was written goes in it. */
export function writeOpened(group: string): void {
  const typed = textOpening()?.typed ?? null;
  const st = useStore.getState();
  if (typed === null || !members(st.doc.objects, group).length) return;
  if (!typed.trim()) return st.commit((d) => ({ ...d, objects: d.objects.filter((o) => o.text?.group !== group) }));
  st.checkpoint();
  void updateText(group, { content: typed }, true);
  endWriting(group);
}

/** NOVAstitch (module q, B69): the text field is empty: nothing is shown, and nothing is generated for it. */
export function emptyWriting(group: string): void {
  clearTimeout(pauses.get(group));
  pauses.delete(group);
  const spec = shownSpec(group);
  if (spec) blankDraft(group, spec);
}

/** NOVAstitch (module q, B69): the lettering is left (another selection, Esc, a click elsewhere): it is finished now. */
export function endWriting(group: string): void {
  if (waiting.has(group)) start(group);
  else if (!busy.has(group) && draftOf(group)?.settled === false) dropDraft(group);
}

const writing = () => waiting.size > 0 || busy.size > 0;
setWriter({ busy: (group) => busy.has(group), laid: (group, spec, objs) => void lastLayout.set(group, { key: specKey(spec), objs }) });
setFinisher({
  unfinished: () => writing() || meeting(),
  writing,
  finish: async (whole) => {
    for (;;) {
      const r = await finishWriting();
      if (!r.ok || !whole || !meeting()) return r;
      await finishMeetings();
    }
  },
  stuck: () => hung,
  giveUp: () => dropWriting(),
});

// NOVAstitch (module q, B69): the shapes leave when the engine has given the plan of the design with the lettering in it;
// a lettering no longer selected is finished at once
useStore.subscribe((s, prev) => {
  if (s.selection !== prev.selection && waiting.size)
    for (const g of [...waiting.keys()]) if (pauses.has(g) && s.editingText !== g && !s.doc.objects.some((o) => o.text?.group === g && s.selection.includes(o.id))) start(g);
  if (s.plan === prev.plan && s.planError === prev.planError && s.planning === prev.planning) return;
  // not the plan of a design before this one, that ended late
  if (!s.planning && (s.planError || (s.plan && planObjects.get(s.plan) === s.doc.objects))) stitchesReady();
});

// NOVAstitch (module q, B71): the edit in progress goes in the autosave, beside the design (never in a file): the window
// closed in the middle finds it at the next start. Written at every edit; taken away once the design has it (store.ts).
const saveWriting = () => {
  if (useStore.getState().prefs.autosave) writeWriting();
};
onDrafts(() => {
  if (currentDrafts().some((d) => !d.settled && d.shapes?.length !== 0)) saveWriting();
});

/** At the start: the edits the last session did not finish (once the modules, which lay the lettering out too, have started). */
export async function resumeWriting(): Promise<void> {
  await modulesReady();
  const left = readWriting().filter((d) => {
    const now = textSpec(d.group);
    return now && !textLocked(d.group) && specKey(now) !== specKey({ ...now, ...d.spec });
  });
  if (!left.length) return;
  useStore.getState().checkpoint();
  await Promise.all(left.map((d) => queueEdit(d.group, d.spec, true, undefined, true)));
}

/** NOVAstitch (module q, B71): the edits that could not be finished are given up: the design stays as it is. */
export function dropWriting(): void {
  for (const [g, e] of [...waiting]) {
    clearTimeout(pauses.get(g));
    pauses.delete(g);
    waiting.delete(g);
    for (const f of e.done) f(false);
  }
  epoch++;
  hung = false;
  busy.clear();
  running.clear();
  for (const d of currentDrafts()) dropDraft(d.group);
  saveWriting();
}
