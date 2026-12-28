// Module q (B166, rev 2836, human decision-maker): in some fonts the lower-case keys give something else (a second shape,
// the letter with a dot). The font says it (lib/fonts.ts, lowercaseNote), and it is read where the font is chosen and where
// one writes: a full amber dot and the phrase, the same in both places.

import { useEffect, useState } from "react";
import { HIGH_KEY, loadFont, type LowercaseNote as Note } from "../../lib/fonts";
import { FALLBACK, getLanguage, useLanguage } from "../core/i18n";
import type { FontInfo } from "./model";

/** In the program's language, else in English, else in the one there is. */
const said = (note: Note) => note[getLanguage()] ?? note[FALLBACK] ?? Object.values(note)[0]!;

export function LowercaseNote({ note }: { note?: Note }) {
  useLanguage();
  if (!note) return null;
  const text = said(note);
  return (
    <span className="nova-lowercase" title={text} data-nova-anchor="k.lowercase">
      <i aria-hidden />
      {text}
    </span>
  );
}

/** Of the font a lettering is written with. */
export function LowercaseOf({ font }: { font: string }) {
  const [got, setGot] = useState<{ font: string; note?: Note }>();
  useEffect(() => {
    let on = true;
    loadFont(font).then(
      (f) => on && setGot({ font, note: f.kind === "embroidery" ? f.lowercase : undefined }),
      () => {},
    );
    return () => void (on = false);
  }, [font]);
  return got?.font === font ? <LowercaseNote note={got.note} /> : null;
}

const own = (info: FontInfo) => (info[HIGH_KEY] && typeof info[HIGH_KEY] === "object" ? info[HIGH_KEY] : {}) as { lowercase?: Record<string, string> };
/** The phrase in the Font Creator's field, and the font's info with another: in the program's language, the others stay. */
export const lowercaseIn = (info: FontInfo): string => own(info).lowercase?.[getLanguage()] ?? "";
export function withLowercase(info: FontInfo, text: string): FontInfo {
  const { lowercase, ...rest } = own(info);
  const { [getLanguage()]: _was, ...others } = lowercase ?? {};
  void _was;
  const now = { ...others, ...(text ? { [getLanguage()]: text } : {}) };
  const key = { ...rest, ...(Object.keys(now).length ? { lowercase: now } : {}) };
  return { ...info, [HIGH_KEY]: Object.keys(key).length ? key : undefined } as FontInfo;
}
