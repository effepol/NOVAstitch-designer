// Module r, phase 2: the contract tests on the design (commands, record, parameters). On the engine's
// real plan where it matters (fontkit's WebAssembly engine).
// r.5  one command = one Undo step; Undo gives the design back as it was
// r.6  nothing changes without a command (opening, planning, saving)
// r.8  starts and ends set by hand: keep / override («ask» keeps until the dialog, phase 3)
// r.10 a jump left without a trim and longer than «Rasafilo sui salti oltre» counts as a trim
// r.11 colours: «keep» never changes their order; «may» never adds a colour change
// r.12 locked objects, the user's trims and stops, and connections chosen by hand stay
// r.14 a gap in sight longer than «Cucitura dritta fino a»: a trim, no passage; the passages' stitch
//      from the parameter, at most 2.5 mm
// r.17 the parameters saved in the .nsd and read again; the preset; a design without them = the preset

import { check, done } from "../core/testkit";
import { useStore, emptyDoc } from "../../store";
import type { DesignObject, StitchDocument } from "../../types";
import { runCommand } from "../core/commands";
import { fillRect, planOf, satin } from "../font-creator/fontkit";
import { readProject } from "../format/read";
import { nsdText } from "../format/serialize";
import { registerClassicOptimize, registerOptimizerCommands } from "./install";
import { docModel, optimizationsOf, paramsOf } from "./doc";
import { optimizeDesign } from "./commands";
import { measure } from "./measure";
import { model, square } from "./fixtures";
import { PRESET, PRESET_ID } from "./params";

const off = registerOptimizerCommands();
const offClassic = registerClassicOptimize();
const s = () => useStore.getState();
const RED = { id: "k1", name: "Rosso", color: "#cc0000", brand: "", code: "" };
const BLUE = { id: "k2", name: "Blu", color: "#0000cc", brand: "", code: "" };
const json = (d: StitchDocument) => JSON.stringify(d);
const withThread = (o: DesignObject, thread: string): DesignObject => ({
  ...o,
  thread,
});
const start = (objects: DesignObject[], more: Partial<StitchDocument> = {}) =>
  s().setDoc({ ...emptyDoc(), threads: [RED, BLUE], objects, ...more });
const ids = () => s().doc.objects.map((o) => o.id);
const links = (d: StitchDocument) =>
  (planOf(d).links ?? []).filter((l) => l.kind !== "colorChange");

// three fills, the passage under T (as r.1)
const grid = () => [
  fillRect("A", 0, 0, 10, 10, 0),
  fillRect("H", 20, 20, 10, 10, 0),
  fillRect("T", 8, 8, 14, 14, 45),
];

// --- r.5 ------------------------------------------------------------------------------------------------
{
  start(grid());
  const was = json(s().doc);
  const steps = s().past.length;
  runCommand("r.optimize.classic", {});
  check(
    s().past.length === steps + 1 && json(s().doc) !== was,
    "r.5: «Ottimizza disegno» is one Undo step",
  );
  s().undo();
  check(json(s().doc) === was, "r.5: Undo gives the design back exactly");
  runCommand("r.optimize.classic", {});
  const once = json(s().doc);
  const n = s().past.length;
  runCommand("r.optimize.classic", {});
  check(
    s().past.length === n && json(s().doc) === once,
    "r.5: optimized again with nothing to gain: no change, no Undo step",
  );
}

// --- r.6 ------------------------------------------------------------------------------------------------
{
  start(grid());
  const was = json(s().doc);
  planOf(s().doc);
  const reopened = readProject(
    "Prova.nsd",
    new TextEncoder().encode(nsdText(s().doc)),
  ).doc;
  check(
    json(s().doc) === was &&
      !optimizationsOf(reopened).length &&
      !reopened.nova?.optimizer,
    "r.6: planning, saving and opening change nothing, add no optimizer field",
  );
  docModel(s().doc, null);
  check(
    json(s().doc) === was,
    "r.6: building the optimizer's map changes nothing",
  );
}

// --- r.8 ------------------------------------------------------------------------------------------------
{
  const handStart: [number, number] = [0.5, 9.5];
  const hand = () => [
    { ...fillRect("A", 0, 0, 10, 10, 0), start: handStart },
    fillRect("H", 20, 20, 10, 10, 0),
    fillRect("T", 8, 8, 14, 14, 45),
  ];
  const startOf = (id: string) =>
    s().doc.objects.find((o) => o.id === id)?.start;
  start(hand());
  runCommand("r.optimize.classic", { manualSE: "keep" });
  check(
    JSON.stringify(startOf("A")) === JSON.stringify(handStart),
    "r.8: «rispetta»: the start set by hand stays",
  );
  start(hand());
  runCommand("r.optimize.classic", { manualSE: "override" });
  check(
    JSON.stringify(startOf("A")) !== JSON.stringify(handStart),
    "r.8: «scavalca»: the optimizer chooses the start",
  );
  start(hand());
  runCommand("r.optimize.classic", {});
  check(
    JSON.stringify(startOf("A")) === JSON.stringify(handStart),
    "r.8: «chiedi» (the preset): kept until the user answers",
  );
  start(hand(), {
    nova: { schemaVersion: 1, optimizer: { manualSE: "override" } },
  } as Partial<StitchDocument>);
  runCommand("r.optimize.classic", {});
  check(
    JSON.stringify(startOf("A")) !== JSON.stringify(handStart),
    "r.8: the design's parameter «scavalca» is followed",
  );
  const again = json(s().doc);
  runCommand("r.optimize.classic", { manualSE: "keep" });
  check(
    json(s().doc) === again,
    "r.8: starts set by an earlier optimization are not taken for ones set by hand",
  );
}

// --- r.10 -----------------------------------------------------------------------------------------------
{
  const m = model([square("A", 0, 0, 5), square("B", 20, 0, 5)]);
  const at = (x: number): [number, number] => [x, 2];
  const steps = (trim: boolean, to: number) => [
    {
      kind: "sew" as const,
      piece: "A",
      reverse: false,
      start: at(0),
      end: at(5),
    },
    { kind: "jump" as const, from: at(5), to: at(to), trim },
    {
      kind: "sew" as const,
      piece: "B",
      reverse: false,
      start: at(to),
      end: at(to),
    },
  ];
  const long = measure(m, steps(false, 20));
  check(
    long.trims === 1 && long.jumps === 0 && long.longJumps === 1,
    `r.10: a 15 mm jump without a trim (over 10 mm) counts as a trim (${long.trims}, ${long.jumps})`,
  );
  const short = measure(m, steps(false, 12));
  check(
    short.trims === 0 && short.jumps === 1,
    `r.10: a 7 mm jump without a trim is a jump (${short.trims}, ${short.jumps})`,
  );
  const own = measure(
    {
      ...m,
      pieces: m.pieces.map((p) => (p.id === "A" ? { ...p, minJump: 20 } : p)),
    },
    steps(false, 20),
  );
  check(
    own.trims === 0 && own.jumps === 1,
    "r.10: … unless the object's «Salto minimo» is longer",
  );
  check(
    m.sewThrough === 3 && m.trimDistance === 10,
    "r.10: the thresholds are the Machine section's (3 mm and 10 mm by default)",
  );
  start(grid(), {
    machine: {
      ...emptyDoc().machine,
      sewThrough: 2,
      trimDistance: 8,
    } as StitchDocument["machine"],
  });
  const b = docModel(s().doc, null);
  check(
    b.model.sewThrough === 2 && b.model.trimDistance === 8,
    "r.10: … read from the design",
  );
}

// --- r.11 -----------------------------------------------------------------------------------------------
{
  const three = () => [
    withThread(fillRect("R1", 0, 0, 6, 6, 0), "k1"),
    withThread(fillRect("B1", 0, 20, 6, 6, 0), "k2"),
    withThread(fillRect("R2", 0, 40, 6, 6, 0), "k1"),
  ];
  const colours = (d: StitchDocument) =>
    d.objects.filter((o) => !/-rp\d+$/.test(o.id)).map((o) => o.thread);
  const changes = (d: StitchDocument) =>
    colours(d).filter((c, i, a) => i > 0 && c !== a[i - 1]).length;
  start(three());
  runCommand("r.optimize.classic", {});
  check(
    colours(s().doc).join() === "k1,k2,k1",
    `r.11: «lascia»: the colours in their order (${colours(s().doc).join()})`,
  );
  start(three(), {
    nova: { schemaVersion: 1, optimizer: { colorOrder: "may" } },
  } as Partial<StitchDocument>);
  runCommand("r.optimize.classic", {});
  check(
    changes(s().doc) === 1 && colours(s().doc).join() === "k1,k1,k2",
    `r.11: «può cambiare»: the reds together, one colour change less (${colours(s().doc).join()})`,
  );
  // the blue lies on the second red: the red cannot come before it
  const over = () => [
    withThread(fillRect("R1", 0, 0, 6, 6, 0), "k1"),
    withThread(fillRect("B1", 0, 20, 6, 6, 0), "k2"),
    withThread(fillRect("R2", 2, 22, 6, 6, 0), "k1"),
  ];
  start(over(), {
    nova: { schemaVersion: 1, optimizer: { colorOrder: "may" } },
  } as Partial<StitchDocument>);
  runCommand("r.optimize.classic", {});
  check(
    changes(s().doc) <= 2 && colours(s().doc).join() === "k1,k2,k1",
    `r.11: «può cambiare» never against what lies on what, never a colour change more (${colours(s().doc).join()})`,
  );
}

// --- r.12 -----------------------------------------------------------------------------------------------
{
  const row = () => [
    fillRect("C", 40, 0, 6, 6, 0),
    fillRect("A", 0, 0, 6, 6, 0),
    fillRect("B", 20, 0, 6, 6, 0),
  ];
  start(row().map((o) => (o.id === "C" ? { ...o, locked: true } : o)));
  runCommand("r.optimize.classic", {});
  const c0 = s().doc.objects.find((o) => o.id === "C")!;
  check(
    ids()[0] === "C" &&
      JSON.stringify(c0) === JSON.stringify({ ...row()[0], locked: true }),
    `r.12: a locked object keeps its place and is not touched (${ids().join()})`,
  );
  start(
    row().map((o) =>
      o.id === "A"
        ? { ...o, trimAfter: true }
        : o.id === "B"
          ? { ...o, stopAfter: true }
          : o,
    ),
  );
  runCommand("r.optimize.classic", {});
  const A = s().doc.objects.find((o) => o.id === "A")!;
  const B = s().doc.objects.find((o) => o.id === "B")!;
  check(
    A.trimAfter && B.stopAfter,
    "r.12: the user's trim and stop stay on their objects",
  );
  check(
    links(s().doc).some(
      (l) =>
        l.from === s().doc.objects.indexOf(A) && l.kind === "trim" && l.manual,
    ) || s().doc.objects.indexOf(A) === s().doc.objects.length - 1,
    "r.12: … and the machine still trims after A",
  );
  start(row().map((o) => (o.id === "C" ? { ...o, link: "join" as const } : o)));
  runCommand("r.optimize.classic", {});
  check(
    ids().slice(0, 2).join() === "C,A",
    `r.12: a connection chosen by hand: the object and the next keep their places (${ids().join()})`,
  );
}

// --- r.14 -----------------------------------------------------------------------------------------------
{
  const apart = () => [
    satin("S2", 30, 0, 30, 10, 2),
    satin("S1", 0, 0, 0, 10, 2),
  ];
  start(apart());
  runCommand("r.optimize.classic", {});
  check(
    !s().doc.objects.some((o) => /-rp\d+$/.test(o.id)),
    "r.14: a gap in sight longer than «Cucitura dritta fino a»: no passage",
  );
  check(
    links(s().doc).some((l) => l.kind === "trim"),
    "r.14: … the machine trims",
  );
  const stitchOf = (d: StitchDocument) =>
    (
      d.objects.find((o) => /-rp\d+$/.test(o.id))?.stitch as
        | { length?: number }
        | undefined
    )?.length;
  start(grid(), {
    nova: { schemaVersion: 1, optimizer: { runLength: 2 } },
  } as Partial<StitchDocument>);
  runCommand("r.optimize.classic", {});
  check(
    stitchOf(s().doc) === 2,
    `r.14: the passage's stitch is the parameter's (${stitchOf(s().doc)} mm)`,
  );
  start(grid(), {
    nova: { schemaVersion: 1, optimizer: { runLength: 4 } },
  } as Partial<StitchDocument>);
  runCommand("r.optimize.classic", {});
  check(
    stitchOf(s().doc) === 2.5,
    `r.14: … never longer than 2.5 mm (${stitchOf(s().doc)} mm)`,
  );
}

// --- r.17 -----------------------------------------------------------------------------------------------
{
  start(grid());
  check(
    JSON.stringify(paramsOf(s().doc)) === JSON.stringify(PRESET),
    "r.17: a design without the fields: the preset's values",
  );
  start(grid(), {
    nova: {
      schemaVersion: 1,
      optimizer: { hiddenRuns: false, fillMargin: 2, afterEdit: "follow" },
    },
  } as Partial<StitchDocument>);
  const p = paramsOf(s().doc);
  check(
    !p.hiddenRuns &&
      p.fillMargin === 2 &&
      p.afterEdit === "follow" &&
      p.runLength === PRESET.runLength,
    "r.17: the design's values, the others the preset's",
  );
  // rev 2051: options.coverMinWidth left the standard; only r's own parameter counts (base 1.5 mm)
  start(grid(), {
    options: {
      ...emptyDoc().options,
      coverMinWidth: 2.5,
    } as StitchDocument["options"],
  });
  const fromOptions = paramsOf(s().doc).coverMinWidth;
  start(grid(), {
    nova: { schemaVersion: 1, optimizer: { coverMinWidth: 2.5 } },
  } as Partial<StitchDocument>);
  check(
    fromOptions === 1.5 && paramsOf(s().doc).coverMinWidth === 2.5,
    `r.17: the narrowest covering column is r's parameter (nova.optimizer.coverMinWidth), not options.coverMinWidth (${fromOptions})`,
  );
  start(grid(), {
    nova: { schemaVersion: 1, optimizer: { fillMargin: 1.5 } },
  } as Partial<StitchDocument>);
  runCommand("r.optimize.classic", {});
  const reopened = readProject(
    "Ottimizzato.nsd",
    new TextEncoder().encode(nsdText(s().doc)),
  ).doc;
  const rec = optimizationsOf(reopened)[0];
  check(
    !!rec &&
      rec.params.fillMargin === 1.5 &&
      rec.params.hiddenRuns === true &&
      !("linkMax" in rec.params),
    "r.17: the values used, saved with the record and read again",
  );
  check(
    JSON.stringify(reopened.nova?.optimizer?.preset) ===
      JSON.stringify(PRESET_ID) && reopened.nova?.optimizer?.fillMargin === 1.5,
    `r.17: the preset written with the values (${JSON.stringify(reopened.nova?.optimizer)})`,
  );
  check(
    json(optimizeDesign(reopened).doc) === json(reopened),
    "r.17: the design read again is already optimized: nothing to change",
  );
}

// --- fills between trims -------------------------------------------------------------------------------
{
  // far apart: every connection a trim, so where a fill starts and ends changes nothing
  const far = () => [
    fillRect("F3", 60, 40, 12, 12, 45),
    fillRect("F1", 0, 0, 12, 12, 0),
    fillRect("F2", 30, 20, 20, 12, 90),
  ];
  start(far());
  const stitchesBefore = planOf(s().doc).stats.stitches;
  runCommand("r.optimize.classic", {});
  const set = s()
    .doc.objects.filter((o) => o.start || o.end)
    .map((o) => o.id);
  check(
    set.length === 0,
    `between trims a fill keeps the engine's start and end (set on ${set.join() || "none"})`,
  );
  const after = planOf(s().doc).stats.stitches;
  check(
    after <= stitchesBefore + 10,
    `… so no travel inside it (${stitchesBefore} → ${after} stitches)`,
  );
}

off();
offClassic();
done("r phase 2 (r.5, r.6, r.8, r.10, r.11, r.12, r.14, r.17)");
