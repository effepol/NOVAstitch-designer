// Module q: a variety's little picture, sewn by the engine.

import { useEffect, useState } from "react";
import { engine } from "../../engine/client";
import type { Preset } from "../preset-files/types";
import { LINE_COLOR, thumbnail } from "../varieties/thumbs";
import { carveOf, kindOfData } from "./model";

export function Thumb({ p }: { p: Preset }) {
  const kind = kindOfData(p.data) === "fill" ? "tatami" : "satin";
  const [svg, setSvg] = useState<string | null>(null);
  // the picture changes with the preset: its revision is in the key
  const key = `q:${p.id}:${p.rev}`;
  useEffect(() => {
    let on = true;
    const { type: _type, ...patch } = p.data;
    // as module n's list: a smaller carving, so the motif shows on the little sample
    thumbnail(key, kind, carveOf(p.data) ? { ...patch, carveSize: 4 } : patch, (doc) => engine.exportPlan(doc)).then((s) => on && setSvg(s), () => {});
    return () => {
      on = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, kind]);
  const [width, height] = kind === "satin" ? [64, 18] : [48, 48];
  return <span style={{ width, height, display: "block", color: LINE_COLOR }} data-nova-thumb={kind} dangerouslySetInnerHTML={{ __html: svg ?? "" }} />;
}
