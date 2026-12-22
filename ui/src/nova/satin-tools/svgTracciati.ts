// Import SVG come tracciati senza punto (rev 2342, via del decisore): an SVG that is not already digitized comes in as
// tracciati to digitize, {"type":"none"} (in the .nsd standard: shown, not stitched), with its shape, colour and name.
// The stitch the import would have given is kept in the object's nova space (nova.suggested). An SVG made with
// Ink/Stitch (inkstitch:) or by NOVAstitch/Filum (filum:) is already digitized and keeps its stitches.
// Lettering from the SVG's texts becomes tracciati too: a fill glyph's outline as it is, a satin glyph's area.
// A fill and an outline of one element stay two objects, as the import makes them today.

import type { DesignObject, StitchDocument, SubPath } from "../../types";
import { satinOutline } from "./outline";

/** An SVG with stitches of Ink/Stitch or of NOVAstitch/Filum (an attribute, not the namespace only: Inkscape with the
 *  Ink/Stitch extension declares it on plain artwork too; decisore): its stitches are kept. */
export const isDigitizedSvg = (text: string): boolean => /\s(inkstitch|filum):[a-z_]+\s*=/.test(text);

/** A satin glyph's area (its two rails as one closed outline); else its paths. */
function areaOf(o: DesignObject): SubPath[] {
  if (o.stitch.type !== "satin") return o.paths;
  const ring = satinOutline(o);
  return ring ? [{ closed: true, nodes: ring.map((p) => ({ p })) }] : o.paths;
}

/** One object as a tracciato: no stitches, its stitch as the suggestion, no text, no minimum jump. */
export function asTracciato(o: DesignObject): DesignObject {
  if (o.stitch.type === "none") return o;
  const { text: _text, minJump: _jump, ...rest } = o;
  void _text;
  void _jump;
  return { ...rest, paths: o.text ? areaOf(o) : o.paths, stitch: { type: "none" }, nova: { ...o.nova, suggested: o.stitch } };
}

/** The design's objects as tracciati. */
export function asTracciati(doc: StitchDocument): StitchDocument {
  return { ...doc, objects: doc.objects.map(asTracciato) };
}
