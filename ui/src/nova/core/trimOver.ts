// NOVAstitch (module 0, rev 2553): «Trim over» of a lettering (text.nova.trimOver, mm). Within the lettering a way over
// nothing longer than this is trimmed, a shorter one is not; unset: the design's «Sew straight up to» (machine.sewThrough).
// The rule itself is the engine's (assemble.rs): no trim and no minimum jump is written on the pieces. «Optimise design»
// works with the design's rules and lays the value to rest (trimOverRests) in the letterings it may touch: it stays
// written, and holds again as soon as the lettering is edited.

import { PROTECTIONS } from "../font-creator/protect";
import type { DesignObject, StitchDocument } from "../../types";
import type { TextNova, TextSpec } from "../../lib/text";

/** The longest, mm. */
export const TRIM_OVER_MAX = 50;

/** The lettering's choices with this length; undefined: the design's. */
export function withTrimOver(nova: TextNova | undefined, trimOver: number | undefined): TextNova {
  const { trimOver: _was, trimOverRests: _r, ...rest } = nova ?? {};
  void _was, void _r;
  return trimOver === undefined ? rest : { ...rest, trimOver: Math.max(0, Math.min(TRIM_OVER_MAX, trimOver)) };
}

/** A lettering edited: its own length holds again. */
export function awake<S extends TextSpec>(spec: S): S {
  if (spec.nova?.trimOverRests === undefined) return spec;
  const { trimOverRests: _r, ...nova } = spec.nova;
  void _r;
  return { ...spec, nova };
}

/** The spec the letters are laid out with: their ways do not depend on where the thread is then trimmed. */
export const layoutSpec = (spec: TextSpec): TextSpec => (spec.nova?.trimOver === undefined ? awake(spec) : { ...spec, nova: withTrimOver(spec.nova, undefined) });

/** The letters laid out, with the lettering's own length. The minimum jump every piece of a font comes with
 *  (protect.ts) is the font's, not the person's: it would hide the length chosen. */
export function withOwnTrim(objects: DesignObject[], spec: TextSpec): DesignObject[] {
  const trimOver = spec.nova?.trimOver;
  if (trimOver === undefined) return objects;
  return objects.map((o) => {
    if (!o.text) return o;
    const out = { ...o, text: { ...o.text, nova: { ...o.text.nova, trimOver } } };
    if (out.minJump === PROTECTIONS.minJump) delete out.minJump;
    return out;
  });
}

/** The design with the letterings' own lengths at rest, the locked letterings aside; the same design when none has one. */
export function atRest(doc: StitchDocument): StitchDocument {
  const locked = new Set(doc.objects.flatMap((o) => (o.locked && o.text ? [o.text.group] : [])));
  const own = (o: DesignObject) => o.text?.nova?.trimOver !== undefined && !o.text.nova.trimOverRests && !locked.has(o.text.group);
  if (!doc.objects.some(own)) return doc;
  return { ...doc, objects: doc.objects.map((o) => (own(o) ? { ...o, text: { ...o.text!, nova: { ...o.text!.nova, trimOverRests: true } } } : o)) };
}
