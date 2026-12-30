// Module q (B239, human decision-maker, rev 3082): what the program says of its own fonts, in its language. Their files, and
// public/nsd-fonts/index.json made from them, have one description, the Italian one; the English ones are here
// (included.en.json, by the font's id). A font of the person's is shown as it says of itself, one with the same id too.

import { getLanguage } from "../core/i18n";
import english from "./included.en.json";

type Words = { description?: string; original?: string };
const EN: Record<string, Words | undefined> = english;

/** The description and the font it comes from, in the program's language; `font`: one of the program's. */
export const includedWords = (font: { key: string } & Words): Words => ({
  description: (getLanguage() === "it" ? undefined : EN[font.key]?.description) ?? font.description,
  original: (getLanguage() === "it" ? undefined : EN[font.key]?.original) ?? font.original,
});

/** What a font of the list says of itself in the program's language. */
export const describedAs = (font: { key: string; source?: string } & Words): string | undefined => (font.source === "bundled" ? includedWords(font).description : font.description);

/** Whether `q` (lower case) is in its description, in either language. */
export const describedWith = (font: { key: string; source?: string } & Words, q: string): boolean =>
  [font.description, font.source === "bundled" ? EN[font.key]?.description : undefined].some((d) => d?.toLowerCase().includes(q));
