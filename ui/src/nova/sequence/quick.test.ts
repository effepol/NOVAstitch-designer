// Module b — «Sequenza lenta» (contract, corrections of build 0.3.0-3, item 4): with 100 objects
// and more the panel and the layers do not work everything out again at every change. While the
// design is dragged on the canvas they keep the document before the drag; a row is drawn again
// only when what it shows changed; the layers' marks are worked out once per document and plan.

import { check, done } from "../core/testkit";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { useStore, emptyDoc } from "../../store";
import type { DesignObject, StitchDocument } from "../../types";
import { panelRows, rowOf, indexOf, type SequenceRow } from "./rows";
import { sameRow, SequenceView } from "./SequencePanel";
import { stillDoc, stillOf } from "./branch";
import { connectionsOf, startEndMarksOf } from "./overlay";
import { fullPlan } from "./dst";
import { square } from "./fixture";

const s = () => useStore.getState();
const many = (n: number): DesignObject[] => Array.from({ length: n }, (_, i) => square(`o${i}`, { name: `Ogg ${i}`, paths: [{ closed: true, nodes: [[0, 0], [8, 0], [8, 8], [0, 8]].map(([x, y]) => ({ p: [x + (i % 12) * 12, y + Math.floor(i / 12) * 12] as [number, number] })) }] }));
const moved = (doc: StitchDocument, id: string, dx: number): StitchDocument => ({
  ...doc,
  objects: doc.objects.map((o) => (o.id === id ? { ...o, paths: o.paths.map((sp) => ({ ...sp, nodes: sp.nodes.map((nd) => ({ ...nd, p: [nd.p[0] + dx, nd.p[1]] as [number, number] })) })) } : o)),
});
const objRows = (doc: StitchDocument): SequenceRow[] => panelRows(doc).flatMap((r) => (r.kind === "object" ? [r.row] : []));

const doc0: StitchDocument = { ...emptyDoc(), threads: [{ id: "t1", name: "Rosso", color: "#cc0000", brand: "", code: "" }], objects: many(120) };

// rows: the index is built once per document, the rows are the same as before
{
  const rows = objRows(doc0);
  check(rows.length === 120, `120 objects, 120 rows (${rows.length})`);
  check(indexOf(doc0) === indexOf(doc0) && indexOf(doc0).get("o7") === 7, "the order of the objects is worked out once per document");
  check(rows.every((r) => sameRow(r, rowOf(doc0, r.ids))), "each row is the same as worked out on its own");
}

// one object moved: only its row changes, the other 119 are the same (not drawn again)
{
  const before = objRows(doc0);
  const after = objRows(moved(doc0, "o5", 3));
  const changed = after.filter((r, i) => !sameRow(before[i], r)).map((r) => r.key);
  check(changed.length === 1 && changed[0] === "o5", `one object moved: one row to draw again (${changed.join()})`);
  const renamed = objRows({ ...doc0, objects: doc0.objects.map((o) => (o.id === "o9" ? { ...o, name: "Nuovo" } : o)) });
  check(renamed.filter((r, i) => !sameRow(before[i], r)).length === 1, "one object renamed: one row to draw again");
  const trims = objRows({ ...doc0, objects: doc0.objects.map((o) => (o.id === "o3" ? { ...o, trimAfter: true } : o)) });
  check(!sameRow(before[3], trims[3]), "a trim after turned on: its row is drawn again");
}

// while the design is dragged on the canvas: the document before the drag, then the new one
{
  s().setDoc(doc0);
  check(stillDoc() === s().doc, "nothing dragged: the document on screen");
  const start = s().doc;
  s().liveTransform({ ids: ["o5"], m: [1, 0, 0, 1, 3, 0] as never }, (d) => moved(d, "o5", 3));
  check(s().doc !== start && stillDoc() === start && stillOf(s()) === start, "dragged: the panel and the layers keep the document before the drag");
  s().liveTransform({ ids: ["o5"], m: [1, 0, 0, 1, 6, 0] as never }, (d) => moved(d, "o5", 3));
  check(stillDoc() === start, "…at every movement of the pointer");
  s().liveTransform(null);
  check(stillDoc() === s().doc && s().doc !== start, "released: they follow the document");
}

// the panel draws the same list as before (rows, numbers, names)
{
  const html = renderToStaticMarkup(createElement(SequenceView, { doc: doc0, selection: ["o3"], counts: null, assisted: false }));
  check((html.match(/data-nova-anchor="b.row"/g) ?? []).length === 120, "the panel draws its 120 rows");
  check(html.includes(">120<") && html.includes("Ogg 119"), "with their place and their name");
}

// the layers: the marks and the connections worked out once per document and plan
{
  const plan = fullPlan(doc0);
  const a = startEndMarksOf(doc0, plan);
  check(startEndMarksOf(doc0, plan) === a && a.length === 240, `the S and E marks: worked out once for the same document and plan (${a.length})`);
  const d2 = moved(doc0, "o5", 3);
  check(startEndMarksOf(d2, fullPlan(d2)) !== a, "…and again for a new plan");
  const c = connectionsOf(doc0, plan);
  check(connectionsOf(doc0, plan) === c, "the connections: the same");
}

done("«Sequenza lenta»: the panel and the layers with 120 objects");
