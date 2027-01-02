// Module n: a variety's little line picture in the page (from Panel.tsx, 23/12).

import { LINE_COLOR } from "./thumbs";
import type { VarietyKind } from "./varieties";

/** The picture inline (not an <img>, where the theme's colours do not reach): its lines take the
 *  theme's text colour and change with the theme by themselves (c.3). The SVG is ours: numbers only. */
export function ThumbView({ kind, svg }: { kind: VarietyKind; svg: string | null }) {
  const box = { width: kind === "satin" ? 64 : 48, height: kind === "satin" ? 18 : 48, display: "block", color: LINE_COLOR } as const;
  return svg ? <span style={box} data-nova-thumb={kind} dangerouslySetInnerHTML={{ __html: svg }} /> : <span style={box} />;
}
