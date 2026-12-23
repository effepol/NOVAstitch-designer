// B18 point 1 (decision rev 2397): no way moves a locked object, or breaks the order Ottimizza chose, as the Sequence.
// Object ▸ Stitch order (Ctrl+], Ctrl+[, Ctrl+Shift+], Ctrl+Shift+[, lib/arrange.ts orderSelection) and Object ▸ Group
// (groupSelection, which brings the objects together) refuse as b.reorder does:
//   ob.1 a locked object selected: front, forward, backward, back and Group leave the order as it is, one message, no step;
//   ob.2 an unlocked object moved past a locked one: allowed (as the Sequence, which refuses only moving a locked one);
//   ob.3 a design optimized: moving one of Ottimizza's objects, or putting one between two, refused with the notice
//        «De-ottimizza prima» (the Sequence's), no step; moving an object outside the optimized block: allowed;
//   ob.4 nothing locked and nothing optimized: as before;
//   ob.5 marked.

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { emptyDoc, useStore } from "../../store";
import { setLanguage, t } from "../core/i18n";
import { groupSelection, orderSelection } from "../../lib/arrange";
import { setOrderLockedOpener } from "../core/orderLocked";
import type { DesignObject, StitchDocument } from "../../types";

setLanguage("it");
const sq = (x: number): DesignObject["paths"] => [{ closed: true, nodes: [[x, 0], [x + 5, 0], [x + 5, 5], [x, 5]].map((p) => ({ p: p as [number, number] })) }];
const obj = (id: string, x: number, locked = false): DesignObject =>
  ({ id, name: id, thread: "t1", paths: sq(x), stitch: { type: "fill", angle: 0, rowSpacing: 0.4 }, visible: true, locked }) as unknown as DesignObject;
const toasts: string[] = [];
let told = 0;
setOrderLockedOpener(async () => (told++, false));
useStore.setState({ toast: ((m: string) => void toasts.push(m)) as never });
const st = () => useStore.getState();
const order = () => st().doc.objects.map((o) => o.id).join("");
const load = (doc: StitchDocument) => {
  st().setDoc(doc);
  st().set({ past: [], future: [] });
};
const design = (objects: DesignObject[], optimized?: string[]): StitchDocument => {
  const d = emptyDoc();
  return { ...d, threads: [{ id: "t1", name: "", color: "#000000", brand: "", code: "" }], objects, ...(optimized ? { nova: { ...d.nova!, optimizations: [{ id: "opt1", objectIds: optimized }] } as never } : {}) };
};
const tick = () => new Promise((r) => setTimeout(r, 0));

(async () => {
  // ---- ob.1
  for (const kind of ["front", "forward", "backward", "back"] as const) {
    load(design([obj("a", 0), obj("b", 10, true), obj("c", 20)]));
    toasts.length = 0;
    st().select(["b"]);
    orderSelection(kind);
    check(order() === "abc" && st().past.length === 0, `ob.1 ${kind} with a locked object selected: the order stays (${order()}), no step`);
    check(toasts.length === 1 && toasts[0] === t("core.lock.title"), `ob.1 ${kind}: the Sequence's message (${toasts.join(" | ")})`);
  }
  // Group brings b and c together: c would come up next to b, so b (locked, selected) would change place
  load(design([obj("b", 10, true), obj("a", 0), obj("c", 20)]));
  toasts.length = 0;
  st().select(["b", "c"]);
  groupSelection();
  check(order() === "bac" && st().past.length === 0 && toasts.includes(t("core.lock.title")), `ob.1 Group that would move a locked object: refused (${order()})`);

  // ---- ob.2
  load(design([obj("a", 0), obj("b", 10, true), obj("c", 20)]));
  st().select(["a"]);
  orderSelection("front");
  check(order() === "bca" && st().past.length === 1, `ob.2 an unlocked object moved past a locked one: allowed (${order()})`);

  // ---- ob.3
  told = 0;
  load(design([obj("a", 0), obj("b", 10), obj("c", 20), obj("d", 30)], ["a", "b", "c"]));
  st().select(["b"]);
  orderSelection("forward");
  await tick();
  check(order() === "abcd" && st().past.length === 0 && told === 1, `ob.3 one of Ottimizza's objects moved: refused with the notice (${order()}, notice ${told})`);
  st().select(["d"]);
  orderSelection("backward");
  await tick();
  check(order() === "abcd" && told === 2, `ob.3 an object put between two of Ottimizza's: refused (${order()})`);
  st().select(["d"]);
  orderSelection("back");
  await tick();
  check(order() === "dabc" && told === 2, `ob.3 moved outside the optimized block: allowed (${order()})`);
  load(design([obj("a", 0), obj("b", 10), obj("c", 20), obj("d", 30)], ["a", "c"]));
  st().select(["a", "d"]);
  groupSelection();
  await tick();
  check(order() === "abcd" && told === 3, `ob.3 Group that would gather an optimized object: refused (${order()})`);

  // ---- ob.4
  load(design([obj("a", 0), obj("b", 10), obj("c", 20)]));
  st().select(["a"]);
  orderSelection("forward");
  check(order() === "bac", `ob.4 nothing locked or optimized: forward as before (${order()})`);
  load(design([obj("a", 0), obj("b", 10), obj("c", 20)]));
  st().select(["a", "c"]);
  groupSelection();
  check(st().doc.objects.filter((o) => o.group).length === 2, "ob.4 Group as before");

  // ---- ob.5
  check(/NOVAstitch \(module m, B18\)/.test(readFileSync(path.join(process.cwd(), "src", "lib", "arrange.ts"), "utf8")), "ob.5 lib/arrange.ts is marked");
  done("ordine-bloccati");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
