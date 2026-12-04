// Module k (Font Creator), part k-3: a cell open in the canvas. The glyph
// becomes the design (its cell as the hoop); what is digitized goes into the
// font; closing the cell gives the user's design back as it was. The label,
// the guides and the outline are drawn by a canvas layer: never objects (k.1, k.2, k.3).

import { check, done } from "../core/testkit";
import { useStore } from "../../store";
import { defaultStitch } from "../../lib/geometry";
import type { DesignObject } from "../../types";
import { cellFrame, cellHoop, cellLines, fromCell, toCell } from "./cell";
import { emptyGlyph, newFont } from "./model";
import { closeCell, openCell, refreshCell, session, setStatus, startFont, changeFont } from "./session";
import { setCapHeight } from "./guides";
import { inkBounds } from "./glyphs";

const line = (id: string, pts: [number, number][]): DesignObject =>
  ({ id, name: id, thread: "k1", visible: true, locked: false, trimAfter: false, stopAfter: false, paths: [{ closed: false, nodes: pts.map((p) => ({ p })) }], stitch: defaultStitch("running") }) as DesignObject;

const userDoc = useStore.getState().doc;
const f = newFont();
f.info = { ...f.info, name: "Prova" };
f.glyphs.A = { ...emptyGlyph(), status: "doing", objects: [line("a1", [[0, 0], [5, -15], [10, 0]])], reference: ["M0 0L5 -15L10 0Z"] };
startFont(f);

// the cell's frame: the glyph's origin and baseline inside it
const c = cellFrame(f);
check(c.w >= 30 && c.h >= 15.9 + 4.9 && c.oy > 15.9 && c.ox > 0, `the cell holds the ascenders and descenders (${c.w} × ${c.h} mm)`);
const there = toCell(f, f.glyphs.A.objects);
check(JSON.stringify(fromCell(f, there)) === JSON.stringify(f.glyphs.A.objects), "into the cell and back: the same glyph");
check(cellLines(f).some((l) => l.id === "baseline" && l.y === c.oy) && cellLines(f).some((l) => l.id === "capHeight" && Math.abs(l.y - (c.oy - 15)) < 1e-9), "the guides in the cell: baseline, cap height at 15 mm over it");

// open the cell of A
openCell("A");
let s = useStore.getState();
check(session().editing === "A", "the cell of A is open");
check(s.doc.hoop.width === cellHoop(f, "A").width && s.doc.hoop.height === cellHoop(f, "A").height, "the design's hoop is the cell");
check(s.doc.objects.length === 1 && !s.doc.objects.some((o) => /A/.test(o.name) && o.id !== "a1"), "k.1 k.3 the design holds the glyph's objects only: no label, no guide, no outline");
check(s.past.length === 0 && s.saved, "the cell starts with its own history");

// digitize: an object added in the canvas goes into the font
s.commit((d) => ({ ...d, objects: [...d.objects, line("bar", [[c.ox + 2, c.oy - 5], [c.ox + 8, c.oy - 5]])] }));
openCell("B"); // writes A back, opens B
check(session().font.glyphs.A.objects.length === 2 && session().dirty, "what is digitized in the cell goes into the glyph");
const bar = session().font.glyphs.A.objects[1];
check(Math.abs(bar.paths[0].nodes[0].p[1] - -5) < 1e-9, "…in the glyph's own coordinates (baseline at 0)");
check(useStore.getState().doc.objects.length === 0 && session().editing === "B", "the cell of B is empty");

// B: a line drawn → in progress; then marked done
useStore.getState().commit((d) => ({ ...d, objects: [line("b1", [[c.ox, c.oy], [c.ox, c.oy - 15]])] }));
closeCell();
check(session().font.glyphs.B.status === "doing", "a glyph with objects is in progress");
setStatus("B", "done");
check(session().font.glyphs.B.status === "done", "…and done when the user says so");

// closed: the user's design is back, untouched
s = useStore.getState();
check(session().editing === null && s.doc === userDoc, "closing the cell gives the user's design back, as it was");

// the font height changes while a cell is open: the glyph stays on the baseline
openCell("A");
changeFont((x) => ({ ...x, guides: setCapHeight(x.guides, 20) }));
refreshCell();
const c20 = cellFrame(session().font);
const b = inkBounds(useStore.getState().doc.objects)!;
check(c20.h > c.h && Math.abs(b.y + b.h - c20.oy) < 1e-6, "a taller font: a taller cell, the glyph still on its baseline");
closeCell();
check(useStore.getState().doc === userDoc, "and the user's design back again");

done("open cell (k-3)");
