// Module r: the pieces from module k's letters (font-creator/letterMap.ts). A lettering «H i T»: every
// piece of every letter is a piece of the model (the i's dot a fill), the font's travel run of the T is
// not (r puts its own passages), the H is sewn in one go (its three columns touch: no jump inside it),
// each piece once, and the same lettering gives the same route.

import { check, done } from "../core/testkit";
import type { DesignObject } from "../../types";
import { fillRect, run, satin } from "../font-creator/fontkit";
import { lettersMaps } from "../font-creator/letterMap";
import { lettersModel } from "./input";
import { measure } from "./measure";
import { optimizeModel } from "./order";

const lettered = (
  objs: DesignObject[],
  letter: number,
  glyph: string,
): DesignObject[] =>
  objs.map(
    (o) => ({ ...o, text: { letter, glyph } }) as unknown as DesignObject,
  );
const H = lettered(
  [
    satin("hl", 0, 0, 0, 10, 1.6),
    satin("hr", 6, 0, 6, 10, 1.6),
    satin("hb", 0, 5, 6, 5, 1.6),
  ],
  1,
  "H",
);
const I = lettered(
  [satin("is", 9, 3, 9, 10, 1.6), fillRect("id", 8.2, 0, 1.6, 1.6, 0)],
  2,
  "i",
);
const T = lettered(
  [
    satin("ta", 12, 0, 12, 10, 1.6),
    run("tt", [
      [12.7, 10],
      [15, 9.8],
      [18, 9.4],
    ]),
    satin("tb", 18, 10, 12, 10, 1.6),
  ],
  3,
  "T",
);
const maps = lettersMaps([...H, ...I, ...T])!;
check(maps?.length === 3, "three letters from module k");

const m = lettersModel(maps, "k1");
check(
  m.pieces.map((p) => `${p.id}:${p.kind}`).join() ===
    "hl:satin,hr:satin,hb:satin,is:satin,id:fill,ta:satin,tb:satin" &&
    m.left.length === 0,
  `every piece of every letter, the dot a fill (${m.pieces.map((p) => p.id).join()})`,
);
check(
  !m.pieces.some((p) => p.id === "tt"),
  "the font's travel run is not a piece",
);

const r = optimizeModel(m);
const sewn = r.steps.flatMap((x) => (x.kind === "sew" ? [x.piece] : []));
check(
  sewn.length === m.pieces.length && new Set(sewn).size === m.pieces.length,
  `each piece sewn once (${sewn.join(", ")})`,
);
const firstH = Math.min(
  ...["hl", "hr", "hb"].map((id) =>
    r.steps.findIndex((x) => x.kind === "sew" && x.piece === id),
  ),
);
const lastH = Math.max(
  ...["hl", "hr", "hb"].map((id) =>
    r.steps.findIndex((x) => x.kind === "sew" && x.piece === id),
  ),
);
check(
  r.steps
    .slice(firstH, lastH + 1)
    .every(
      (x) => x.kind !== "jump" && (x.kind !== "sew" || x.piece.startsWith("h")),
    ),
  "the H in one go: no jump and no other letter inside it",
);
const k = measure(m, r.steps);
check(
  Math.abs(k.trims - r.cost.trims) +
    Math.abs(k.jumps - r.cost.jumps) +
    Math.abs(k.sight - r.cost.sight) <
    1e-6,
  `the search's numbers are the measure's (${k.trims} trims, ${k.jumps} jumps, ${k.sight.toFixed(1)} mm in sight)`,
);
check(
  k.trims <= 2,
  `at most a trim between letters that do not touch (${k.trims})`,
);
check(
  JSON.stringify(
    optimizeModel(lettersModel(lettersMaps([...H, ...I, ...T])!, "k1")).steps,
  ) === JSON.stringify(r.steps),
  "the same lettering: the same route",
);

done("r input k");
