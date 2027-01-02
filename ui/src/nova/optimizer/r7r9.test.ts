// Module r, phase 2: letterings (r.7) and what happens after an edit (r.9).
// r.7 «Ottimizza questo gruppo» on a lettering: the rule saved for its group (nova.optimizations, group);
//     module k's links inside the letters go, r's passages come; the objects stay a lettering (their
//     text spec); k's owner hook answers yes for it; when the lettering is laid out again (the text
//     changed), r.lettering optimizes the new letters; without the design, or for another lettering, it
//     leaves them alone.
// r.9 after an edit to optimized objects: «chiedi» does nothing until answered; «ri-ottimizza»
//     optimizes again; «segui» marks the group as no longer optimized; «Non chiedere più per questo
//     gruppo» keeps the answer in the record.

import { check, done } from "../core/testkit";
import { useStore, emptyDoc } from "../../store";
import type { DesignObject, StitchDocument } from "../../types";
import type { TextSpec } from "../../lib/text";
import { runCommand } from "../core/commands";
import { fillRect, run, satin } from "../font-creator/fontkit";
import { registerClassicOptimize, registerOptimizerCommands } from "./install";
import { letteringPass, ownsLettering, touchedBy } from "./commands";
import { optimizationsOf } from "./doc";

const off = registerOptimizerCommands();
const offClassic = registerClassicOptimize();
const s = () => useStore.getState();
const RED = { id: "k1", name: "Rosso", color: "#cc0000", brand: "", code: "" };
const start = (objects: DesignObject[], more: Partial<StitchDocument> = {}) =>
  s().setDoc({ ...emptyDoc(), threads: [RED], objects, ...more });
const ids = () => s().doc.objects.map((o) => o.id);

// --- r.7 ------------------------------------------------------------------------------------------------
const spec = { group: "g1", content: "HI" } as unknown as TextSpec;
const other = { group: "g2", content: "OK" } as unknown as TextSpec;
const lettered = (
  objs: DesignObject[],
  letter: number,
  glyph: string,
  sp: TextSpec = spec,
): DesignObject[] =>
  objs.map(
    (o) =>
      ({
        ...o,
        text: sp,
        nova: { ...(o.nova ?? {}), letter: { letter, glyph } },
      }) as unknown as DesignObject,
  );
// the letters as the font lays them out: the H's bar drawn first, then its stems; the I apart
const layout = () => [
  ...lettered(
    [
      satin("g1-1b", 0, 5, 6, 5, 1.6),
      satin("g1-1l", 0, 0, 0, 10, 1.6),
      satin("g1-1r", 6, 0, 6, 10, 1.6),
    ],
    1,
    "H",
  ),
  ...lettered([satin("g1-2s", 9, 0, 9, 10, 1.6)], 2, "I"),
];
// as module k sews them today: with a link of its own inside the H
const sewnByK = () => {
  const [b, l, r, i] = layout();
  return [
    l,
    ...lettered(
      [
        run("g1-1l-ltr1", [
          [0, 10],
          [0, 5],
        ]),
      ],
      1,
      "H",
    ),
    b,
    r,
    i,
  ];
};
start([...sewnByK(), fillRect("F", 30, 0, 6, 6, 0)]);
runCommand("r.optimize.group", { ids: ["g1-1b"] });
const rec = optimizationsOf(s().doc);
check(
  rec.length === 1 && rec[0].level === "group" && rec[0].group === "g1",
  `r.7: the rule saved for the lettering's group (${JSON.stringify(rec.map((x) => [x.level, x.group]))})`,
);
check(
  !ids().includes("g1-1l-ltr1"),
  `r.7: k's link inside the letter is gone (${ids().join()})`,
);
check(
  ids()[ids().length - 1] === "F" &&
    s().doc.objects.find((o) => o.id === "F")!.start === undefined,
  "r.7: the objects outside the lettering are not touched",
);
check(
  s()
    .doc.objects.filter((o) => o.id.startsWith("g1"))
    .every((o) => (o.text as TextSpec | undefined)?.group === "g1"),
  "r.7: every object of the lettering, passages included, is still the lettering's (editable text)",
);
check(
  rec[0].objectIds.every((id) => id.startsWith("g1")),
  "r.7: the record holds the lettering's objects",
);
check(
  ownsLettering(spec, s().doc) &&
    !ownsLettering(other, s().doc) &&
    !ownsLettering(spec, undefined),
  "r.7: k's owner hook: yes for this lettering, no for another or without the design",
);
// laid out again (as k.rami gives it when r owns the lettering): r.lettering optimizes the new letters
const again = letteringPass(spec, layout(), s().doc);
const sewn = again.filter((o) => !/-rp\d+$/.test(o.id)).map((o) => o.id);
check(
  again.length >= 4 && sewn.indexOf("g1-1b") > 0,
  `r.7: the lettering laid out again is optimized again (${again.map((o) => o.id).join()})`,
);
check(
  JSON.stringify(letteringPass(other, layout(), s().doc)) ===
    JSON.stringify(layout()) &&
    JSON.stringify(letteringPass(spec, layout(), undefined)) ===
      JSON.stringify(layout()),
  "r.7: another lettering, or no design: the letters as they come",
);

// --- r.9 ------------------------------------------------------------------------------------------------
const grid = () => [
  fillRect("A", 0, 0, 10, 10, 0),
  fillRect("H", 20, 20, 10, 10, 0),
  fillRect("T", 8, 8, 14, 14, 45),
];
const optimized = (afterEdit?: string) => {
  start(
    grid(),
    afterEdit
      ? ({
          nova: { schemaVersion: 1, optimizer: { afterEdit } },
        } as Partial<StitchDocument>)
      : {},
  );
  runCommand("r.optimize.classic", {});
  // the user moves H a little (an edit the optimizer did not make)
  s().commit((d) => ({
    ...d,
    objects: d.objects.map((o) =>
      o.id === "H"
        ? {
            ...o,
            paths: o.paths.map((p) => ({
              ...p,
              nodes: p.nodes.map((n) => ({
                ...n,
                p: [n.p[0] + 2, n.p[1]] as [number, number],
              })),
            })),
          }
        : o,
    ),
  }));
  return s().doc;
};
{
  const d = optimized();
  const id = optimizationsOf(d)[0].id;
  check(
    touchedBy(d, ["H"]).length === 1 && touchedBy(d, ["nothing"]).length === 0,
    "r.9: the edit touches the optimization of H",
  );
  runCommand("r.afterEdit", { changed: ["H"] });
  check(s().doc === d, "r.9: «chiedi»: nothing done until the user answers");
  runCommand("r.afterEdit", { changed: ["H"], answers: { [id]: "follow" } });
  check(
    optimizationsOf(s().doc)[0].status === "following" &&
      JSON.stringify(s().doc.objects) === JSON.stringify(d.objects),
    "r.9: «segui»: the objects as edited, the group no longer «ottimizzato»",
  );
  check(
    touchedBy(s().doc, ["H"]).length === 0,
    "r.9: … and later edits ask nothing more",
  );
}
{
  const d = optimized("reoptimize");
  runCommand("r.afterEdit", { changed: ["H"] });
  const rec2 = optimizationsOf(s().doc);
  check(
    s().doc !== d && rec2.length === 1 && rec2[0].status === "optimized",
    "r.9: «ri-ottimizza» (the design's parameter): optimized again, one record",
  );
}
{
  const d = optimized();
  const id = optimizationsOf(d)[0].id;
  runCommand("r.afterEdit", {
    changed: ["H"],
    answers: { [id]: "follow" },
    dontAsk: [id],
  });
  const x = optimizationsOf(s().doc)[0];
  check(
    x.dontAsk === true &&
      x.params.afterEdit === "follow" &&
      x.status === "following",
    "r.9: «Non chiedere più per questo gruppo»: the answer kept in the record",
  );
}

off();
offClassic();
done("r phase 2 (r.7, r.9)");
