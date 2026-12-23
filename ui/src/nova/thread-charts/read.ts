// Module q: the program's thread charts, which are base presets of the type
// "threadChart" (NSD standard, SPEC §15), one .nsd each in ui/public/palettes.
// They are loaded one at a time, when someone looks at them. The files are the
// program's own and charts.test.ts checks every one, so here they are only read.

import type { Preset } from "../preset-files/types";

/** A colour of a chart, as in the preset. */
interface ChartThread {
  name: string;
  /** "#rrggbb" */
  color: string;
  code?: string;
}

/** The colours of a chart's file, in its order. */
export function chartThreads(text: string): { name: string; code: string; color: string }[] {
  const p = (JSON.parse(text) as { presets?: Preset[] }).presets?.find((x) => x.type === "threadChart");
  if (!p) throw new Error("no thread chart in the file");
  return chartColours(p);
}

/** The colours of a chart, in its order. */
export function chartColours(p: Preset): { name: string; code: string; color: string }[] {
  return (p.data.threads as ChartThread[]).map((t) => ({ name: t.name, code: t.code ?? "", color: t.color.toLowerCase() }));
}
