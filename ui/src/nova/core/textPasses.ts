// Lettering passes (module 0; Architect, 06/12, for module k's lettering «a rami»): a module changes
// the objects of a lettering right after the layout, inside generateText (lib/text.ts). Every path
// that lays out a lettering goes through it — drawing, typing (live preview), regenerating after an
// edit, batch export — and the font editor's preview (components/LetteringTools.tsx) too, so what is
// shown is what is stitched. The result is part of the lettering's objects, so it is undone in the same
// step as the edit that made it.
//
// - A pass gets the spec and the laid-out objects (embroidery fonts: text.letter and text.glyph set) and
//   returns the objects; it may be async. Passes run in order (lower `order` first, then registration).
// - The same spec gives the same objects: a pass must not depend on anything but its input. `before`,
//   when given (an edit of a lettering already in the design), is only for carrying the user's choices
//   over to the new text (e.g. module k's starts and ends set by hand); they go into the objects' spec.
// - A pass that throws or returns something that is not a list of objects is skipped: the objects stay
//   as they were before it, with a warning in the console. The lettering never breaks.
// - Nothing registered: generateText gives exactly what it gave before.

// - `doc` (contract rev 1888, for module r): the design the lettering is in, read only — a frozen copy of
//   the design as it is when the edit runs. Given only with `before` (an edit of a lettering already in
//   the design); absent for a new lettering and in the font editor's preview, so a pass must work
//   without it. A pass that writes to it fails and is skipped, as any pass that throws.

import type { DesignObject, StitchDocument } from "../../types";
import { useStore } from "../../store";
import type { TextSpec } from "../../lib/text";
import type { LetterPlace } from "../../lib/textLayout";

export interface TextPassContext {
  /** The lettering's objects before this edit, when an edit regenerates a lettering of the design. */
  before?: readonly DesignObject[];
  /** NOVAstitch: the design, read only (a frozen copy); only with `before`. */
  doc?: Readonly<StitchDocument>;
  /** NOVAstitch: where each letter of an embroidery font went, by its number (text.letter): the letter in the font,
   *  the ids its objects have there and the map to its place. Read only; absent for outline fonts. */
  letters?: ReadonlyMap<number, LetterPlace>;
}

export interface TextPassEntry {
  /** "<module>.<name>", unique. */
  id: string;
  module: string;
  /** Lower first; equal orders keep the order of registration. */
  order?: number;
  pass(
    spec: TextSpec,
    objects: DesignObject[],
    ctx: TextPassContext,
  ): DesignObject[] | Promise<DesignObject[]>;
}

/** NOVAstitch (module 0, B152): specs to be laid out with the letters sewn as before the author's way was looked for
 *  (font-creator/authorLetters.ts), nothing measured: for who does not use the result, or compares with a design saved so. */
export const lettersAsBefore = new WeakSet<object>();
// NOVAstitch (module q, data, Architect, B124): the same, sewn as before the letters met at any point of their columns
// (font-creator/recipe/joined.ts).
export const lettersNotJoined = new WeakSet<object>();

const entries = new Map<string, TextPassEntry & { seq: number }>();
let seq = 0;

/** Register a pass; returns the function that removes it. */
export function registerTextPass(e: TextPassEntry): () => void {
  if (entries.has(e.id))
    throw new Error(
      `Text pass "${e.id}" from module "${e.module}" is already registered`,
    );
  const item = { ...e, seq: seq++ };
  entries.set(e.id, item);
  return () => {
    if (entries.get(e.id) === item) entries.delete(e.id);
  };
}

/** The passes in the order they run. */
export function textPasses(): TextPassEntry[] {
  return [...entries.values()].sort(
    (a, b) => (a.order ?? 0) - (b.order ?? 0) || a.seq - b.seq,
  );
}

/** The lettering's objects through every registered pass (nothing registered: `objects` itself). */
export async function runTextPasses(
  spec: TextSpec,
  objects: DesignObject[],
  ctx: TextPassContext = {},
): Promise<DesignObject[]> {
  if (ctx.before && !ctx.doc) ctx = { ...ctx, doc: frozenDoc() };
  let out = objects;
  for (const e of textPasses()) {
    try {
      const next = await e.pass(spec, out, ctx);
      if (!Array.isArray(next))
        throw new Error("it did not return a list of objects");
      out = next;
    } catch (err) {
      console.warn(
        `nova: text pass "${e.id}" (module "${e.module}") failed; the lettering is kept without it`,
        err,
      );
    }
  }
  return out;
}

/** NOVAstitch: a frozen copy of the design in the store (none outside the app). */
function frozenDoc(): Readonly<StitchDocument> | undefined {
  const d = useStore.getState?.().doc;
  return d ? deepFreeze(structuredClone(d)) : undefined;
}

function deepFreeze<T>(v: T): T {
  if (v && typeof v === "object" && !Object.isFrozen(v)) {
    Object.freeze(v);
    for (const k of Object.keys(v)) deepFreeze((v as Record<string, unknown>)[k]);
  }
  return v;
}
