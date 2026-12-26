// NOVAstitch (module 0, rev 2557 and 2559): the choice of «Distanza fra le lettere» (LetterGapRow.tsx). «Uguale» starts from
// the average the font gives this text, worked out once, when it is chosen, and saved: it does not move with the text.

import { loadFont } from "../../lib/fonts";
import { fontLetterGap } from "../../lib/textLayout";
import type { TextNova, TextSpec } from "../../lib/text";
import { textSpec, updateText } from "../../lib/textOps";

/** The widest, mm. */
export const GAP_MAX = 50;

/** The lettering's choices with this distance; undefined: the font's. */
export function withGap(nova: TextNova | undefined, letterGap: number | undefined): TextNova {
  const { letterGap: _was, ...rest } = nova ?? {};
  void _was;
  return letterGap === undefined ? rest : { ...rest, letterGap: Math.max(0, Math.min(GAP_MAX, letterGap)) };
}

/** Where «Uguale» starts: the font's average for the text; a text without two letters side by side: that of «nono». */
export async function startGap(spec: TextSpec): Promise<number> {
  const font = await loadFont(spec.font);
  return (await fontLetterGap(spec, font)) ?? (await fontLetterGap({ ...spec, content: "nono" }, font)) ?? 0;
}

/** «Uguale» chosen: the distance on the lettering, unless it was given one meanwhile. */
export async function chooseEqual(group: string): Promise<void> {
  const before = textSpec(group);
  if (!before) return;
  const gap = await startGap(before);
  const now = textSpec(group);
  if (now && now.nova?.letterGap === undefined) await updateText(group, { nova: withGap(now.nova, gap) });
}
