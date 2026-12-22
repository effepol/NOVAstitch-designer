// Import SVG come tracciati senza punto (rev 2342, via del decisore): an SVG that is not already digitized comes in as
// tracciati to digitize, {"type":"none"} (in the .nsd standard: shown, not stitched), with its shape, colour and name.
// The stitch the import would have given is kept on the object under a namespaced key (SUGGESTED; NSD SPEC §9). An SVG made with
// Ink/Stitch (inkstitch:) or by NOVAstitch/Filum (filum:) is already digitized and keeps its stitches.
// Lettering from the SVG's texts becomes tracciati too: a fill glyph's outline as it is, a satin glyph's area.
// A fill and an outline of one element stay two objects, as the import makes them today.

import type { DesignObject, StitchDocument, SubPath } from "../../types";
import { satinOutline } from "./outline";

/** Real Ink/Stitch or NOVAstitch/Filum parameters on an element (an attribute, not the namespace only: Inkscape with
 *  the Ink/Stitch extension declares it on plain artwork too), the old embroider_… ones included. */
const PARAM = /\s(?:(?:inkstitch|filum):[a-z_]+|embroider_[a-z_]+)\s*=/;
/** An SVG with stitches of Ink/Stitch or of NOVAstitch/Filum somewhere in it. */
export const isDigitizedSvg = (text: string): boolean => PARAM.test(text);

/** The names (Inkscape's label, else the id: what the engine names the object) of the elements carrying stitch
 *  parameters; null when one of them has no name (then the objects are kept as the engine made them). */
export function stitchedNames(text: string): Set<string> | null {
  const names = new Set<string>();
  for (const [, attrs] of text.matchAll(/<(?!\/|\?|!)[\w:.-]+(\s[^>]*)?>/g)) {
    if (!attrs || !PARAM.test(attrs)) continue;
    const name = attrs.match(/\s[\w.-]+:label\s*=\s*"([^"]*)"/)?.[1] ?? attrs.match(/\sid\s*=\s*"([^"]*)"/)?.[1];
    if (name === undefined) return null;
    names.add(name);
  }
  return names;
}

/** Decisore, rev 2347: tracciato by tracciato, only an object whose element has real stitch parameters stays
 *  embroidery; every other object becomes a tracciato to digitize (asTracciato). */
export function tracciatiOf(doc: StitchDocument, text: string): StitchDocument {
  const names = stitchedNames(text);
  if (!names) return doc;
  // a filled element's stroke comes from the engine as «<name> outline» (core svg.rs): the same element
  const stitched = (o: DesignObject) => names.has(o.name) || names.has(o.name.replace(/ outline$/, ""));
  return { ...doc, objects: doc.objects.map((o) => (stitched(o) ? o : asTracciato(o))) };
}

/** A satin glyph's area (its two rails as one closed outline); else its paths. */
function areaOf(o: DesignObject): SubPath[] {
  if (o.stitch.type !== "satin") return o.paths;
  const ring = satinOutline(o);
  return ring ? [{ closed: true, nodes: ring.map((p) => ({ p })) }] : o.paths;
}

/** One object as a tracciato: no stitches, its stitch as the suggestion, no text, no minimum jump. */
/** NSD SPEC §9 (TM, rev 2350): our own data under a key with a reversed domain, never a plain key nor object.nova. */
export const SUGGESTED = "app.novastitch.designer.suggested";

export function asTracciato(o: DesignObject): DesignObject {
  if (o.stitch.type === "none") return o;
  const { text: _text, minJump: _jump, ...rest } = o;
  void _text;
  void _jump;
  return { ...rest, paths: o.text ? areaOf(o) : o.paths, stitch: { type: "none" }, [SUGGESTED]: o.stitch };
}

/** The design's objects as tracciati. */
export function asTracciati(doc: StitchDocument): StitchDocument {
  return { ...doc, objects: doc.objects.map(asTracciato) };
}
