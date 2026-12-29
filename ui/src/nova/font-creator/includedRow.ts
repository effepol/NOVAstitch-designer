// Module q (B205): what the list of the included fonts says of one, from its file: for scripts/include-fonts.mjs, that packs them.

import type { IncludedFont } from "./included";
import { groupsOf, letteringFont, licenceOf, type FontFile } from "./nsdFont";
export { readFontFile } from "./nsdFont";

export function includedRow(x: FontFile, file: string): IncludedFont {
  const f = letteringFont(x, x.font.id), { font, doc } = x;
  const license = String((doc.license as { text?: string } | undefined)?.text ?? "").trim();
  if (!license || !licenceOf(x).trim()) throw new Error(`${file}: a font that comes with the program needs the name and the text of its licence`);
  const original = String((font.original as { name?: string } | undefined)?.name ?? "").trim();
  return {
    key: font.id,
    name: font.name,
    file,
    license,
    ...(original ? { original } : {}),
    ...(typeof font.description === "string" ? { description: font.description } : {}),
    ...(f.lowercase ? { lowercase: f.lowercase } : {}),
    ...(groupsOf(font) ? { groups: groupsOf(font) } : {}),
    size: f.size,
    minScale: f.minScale,
    maxScale: f.maxScale,
    glyphs: f.names.size,
    direction: f.direction,
  };
}
