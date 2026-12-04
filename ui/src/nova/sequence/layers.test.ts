// Module b — test i3.3 (interface 0.3, 02/12): the Sequence panel takes in Filum's Layers.
// Eye, lock and preview on every row; groups that fold, with a name (double-click to rename),
// an eye and a lock; the «Images» section at the bottom (preview, eye, lock, order, remove,
// add), without lock stitches or trims. No «Search», no «Organise». A fixed panel.

import { check, done } from "../core/testkit";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { useStore } from "../../store";
import type { ReferenceImage, StitchDocument } from "../../types";
import { runCommand } from "../core/commands";
import { panels } from "../core/registry";
import { setLanguage } from "../core/i18n";
import { moveReference, removeReference, updateReference } from "../../lib/references";
import { install } from "./install";
import { SequenceView } from "./SequencePanel";
import { dropOnto, panelRows } from "./rows";
import { design, fill, obj, square } from "./corpus";

install();
setLanguage("it");
const s = () => useStore.getState();
const pic = (id: string, name: string): ReferenceImage => ({ id, name, src: "data:image/png;base64,AA==", x: 0, y: 0, width: 10, height: 10, rotation: 0, opacity: 0.5, visible: true, locked: false, placement: "behind" });
/** A, then the group «Cuore» with B and C, then D; two pictures. */
const make = (): StitchDocument => ({
  ...design([obj("A", fill("tatami"), [square(0, 0, 10)]), obj("B", fill("tatami"), [square(20, 0, 10)], { group: "g1" }), obj("C", fill("tatami"), [square(40, 0, 10)], { group: "g1" }), obj("D", fill("tatami"), [square(60, 0, 10)])]),
  groupNames: { g1: "Cuore" },
  references: [pic("p1", "Foto"), pic("p2", "Schizzo")],
});
const html = (doc: StitchDocument, folded: string[] = []) => renderToStaticMarkup(createElement(SequenceView, { doc, selection: [], counts: null, assisted: false, folded }));
const count = (h: string, anchor: string) => (h.match(new RegExp(`data-nova-anchor="${anchor}"`, "g")) ?? []).length;

const p = panels().find((x) => x.id === "b.sequence");
check(!!p && p.fixed === true && p.module === "b", "i3.3 the Sequence panel is fixed (always in the tab row)");

s().setDoc(make());
const h = html(s().doc);
// rows: A, the group, B, C, D in sewing order
const rows = panelRows(s().doc);
check(rows.map((r) => (r.kind === "group" ? `[${r.g.name}]` : r.row.first.id)).join(" ") === "A [Cuore] B C D", `i3.3 sewing order, the group's header above its objects (${rows.map((r) => (r.kind === "group" ? `[${r.g.name}]` : r.row.first.id)).join(" ")})`);
check(count(h, "b.eye") === 5 && count(h, "b.lock") === 5, "i3.3 an eye and a lock on every row and on the group");
check(count(h, "b.thumb") === 4, "i3.3 a preview on every object's row");
check(count(h, "b.group") === 1 && h.includes("Cuore") && count(h, "b.groupFold") === 1, "i3.3 the group with its name and its fold button");
check(count(h, "b.tieStart") === 4 && count(h, "b.trim") === 4, "the Sequence's options stay on every object's row");
// images: preview, eye, lock, order, remove, add; no lock stitches or trims there
const images = h.slice(h.indexOf('data-nova-anchor="b.images"'));
check(count(images, "b.image") === 2 && count(images, "b.imageAdd") === 1 && images.includes("ref-thumb"), "i3.3 the Images section: a row per picture, with its preview, and the add button");
check(images.indexOf("Schizzo") < images.indexOf("Foto"), "i3.3 the picture drawn last at the top (as in the Layers)");
check(!images.includes("b.tieStart") && !images.includes("b.trim") && !images.includes("b.stop"), "i3.3 no lock stitches, trims or stops on the pictures");
const imgButtons = (images.match(/<button/g) ?? []).length;
check(imgButtons === 1 + 2 * 5, `i3.3 each picture: lock, eye, up, down, remove (${imgButtons} buttons with the add one)`);
// correction of build 0.3.0-3 (04/12): a picture's eye promises no Alt-click, an object's eye does
check(images.includes("Nascondi l&#x27;immagine Foto") && !images.includes("Alt+clic") && h.slice(0, h.indexOf('data-nova-anchor="b.images"')).includes("Alt+clic"), "the eye of a picture: no «Alt+clic: mostra solo questo» (only on the objects' eyes, where it works)");
// no Search, no Organise
check(!/Cerca|Organizza|Search|Organi[sz]e|layers-search|type="search"/.test(h), "i3.3 no «Cerca», no «Organizza»");

// the eye, the lock, show only this: one undo step each
let steps = s().past.length;
runCommand("b.setVisible", { ids: ["B", "C"], visible: false });
check(s().doc.objects.filter((o) => !o.visible).map((o) => o.id).join() === "B,C" && s().past.length === steps + 1, "i3.3 the group's eye hides its objects, one undo step");
check(html(s().doc).includes("hidden-obj"), "i3.3 a hidden row shows as hidden");
runCommand("b.setVisible", { ids: ["B", "C"], visible: true });
runCommand("b.showOnly", { ids: ["D"] });
check(s().doc.objects.map((o) => (o.visible ? o.id : "-")).join("") === "---D", "i3.3 alt-click on an eye: only this shows");
runCommand("b.showOnly", { ids: ["D"] });
check(s().doc.objects.every((o) => o.visible), "i3.3 again: everything shows");
steps = s().past.length;
runCommand("b.setLocked", { ids: ["A"], locked: true });
check(s().doc.objects[0].locked && s().past.length === steps + 1, "i3.3 the lock locks, one undo step");
s().undo();
check(!s().doc.objects[0].locked, "i3.3 one undo unlocks");

// groups: fold, rename
const folded = html(s().doc, ["g1"]);
check(count(folded, "b.row") === 2 && count(folded, "b.group") === 1, "i3.3 a folded group hides its rows, its header stays");
runCommand("b.renameGroup", { group: "g1", name: "Cuore rosso" });
check(s().doc.groupNames?.g1 === "Cuore rosso" && html(s().doc).includes("Cuore rosso"), "i3.3 renaming a group");
runCommand("b.renameGroup", { group: "g1", name: "" });
check(!s().doc.groupNames?.g1, "i3.3 an empty name: the group goes back to its automatic name");
// dragging a group moves all of it
const t = dropOnto(s().doc, ["B", "C"], ["D"], "below");
check(JSON.stringify(t) === JSON.stringify({ ids: ["B", "C"], toIndex: 2 }), `i3.3 a group dragged below D moves with all its objects (${JSON.stringify(t)})`);
runCommand("b.reorder", t);
check(s().doc.objects.map((o) => o.id).join("") === "ADBC", "i3.3 … in one step, its objects in their order");
check(dropOnto(s().doc, ["B", "C"], ["C"], "above") === null, "a group dropped on its own object goes nowhere");

// the pictures: Filum's own actions
s().setDoc(make());
updateReference("p1", { visible: false });
updateReference("p1", { locked: true });
check(!s().doc.references![0].visible && s().doc.references![0].locked, "i3.3 a picture's eye and lock (Filum's actions)");
moveReference("p1", 1);
check(s().doc.references!.map((r) => r.id).join() === "p2,p1", "i3.3 a picture's order");
removeReference("p1");
check(s().doc.references!.map((r) => r.id).join() === "p2", "i3.3 removing a picture");

// an empty design still shows the Images section
check(html({ ...design([]), references: [pic("p9", "Sola")] }).includes("Sola"), "i3.3 without objects, the pictures are still there");

done("Sequence = Layers + Sequence (i3.3)");
