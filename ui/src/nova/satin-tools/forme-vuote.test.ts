// NOVAstitch (board B305, rev 3080): no command of «Combine shapes» makes a shape vanish and says it went well.
// A border that crosses itself in two equal halves (a symmetric bow tie) encloses no area for the engine.
//   fv.1 «Divide into regions»: a shape that gives no piece stays as it was, and it is said; the others are divided
//   fv.2 a bow tie that is not symmetric is divided, alone and with another shape
//   fv.3 a shape all under another gives no piece either: it stays, and it is said
//   fv.4 Unite, Subtract, Intersect, Exclude with the symmetric one: nothing changes, the reason said; with the other they work

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { booleanShapes, initSync, shapeBuild } from "../../wasm/pkg/filum_wasm";
import { emptyDoc, useStore } from "../../store";
import type { DesignObject, StitchDocument, SubPath, Vec2 } from "../../types";
import { engine } from "../../engine/client";
import { divideSelection } from "../../lib/shapeBuilder";
import { setLanguage, t } from "../core/i18n";
import { t as tf } from "../i18n/filum";
import { shapeOp, type ShapeOp } from "./forme";

initSync({ module: readFileSync(path.join(process.cwd(), "src", "wasm", "pkg", "filum_wasm_bg.wasm")) });
// the engine's worker does not run in Node: the same wasm functions, called here
const e = engine as unknown as { booleanShapes: unknown; shapeBuild: unknown };
e.booleanShapes = async (doc: StitchDocument, ids: string[], op: string) => JSON.parse(booleanShapes(JSON.stringify(doc), JSON.stringify(ids), op)) as SubPath[];
e.shapeBuild = async (doc: StitchDocument, ids: string[], faces: number[], mode: string) => JSON.parse(shapeBuild(JSON.stringify(doc), JSON.stringify(ids), JSON.stringify(faces), mode));

const st = () => useStore.getState();
const shape = (id: string, pts: Vec2[], dx = 0): DesignObject =>
  ({ id, name: id, thread: "T1", visible: true, locked: false, trimAfter: false, stopAfter: false, paths: [{ closed: true, nodes: pts.map(([x, y]) => ({ p: [x + dx, y] })) }], stitch: { type: "fill", angle: 0, spacing: 0.4, stitchLength: 3, underlay: false } }) as unknown as DesignObject;
const EVEN: Vec2[] = [[0, 0], [20, 20], [20, 0], [0, 20]];
const UNEVEN: Vec2[] = [[0, 0], [20, 22], [20, 0], [0, 15]];
const box = (id: string, x: number, y: number, s: number) => shape(id, [[x, y], [x + s, y], [x + s, y + s], [x, y + s]]);
const start = (objects: DesignObject[], selection = objects.map((o) => o.id)) =>
  useStore.setState({ doc: { ...emptyDoc(), threads: [{ id: "T1", name: "Rosso", color: "#cc0000", brand: "", code: "" }], objects }, past: [], future: [], selection, plan: null, toasts: [] } as never);
const said = () => (st() as unknown as { toasts: { text: string }[] }).toasts.map((x) => x.text);
const has = (o: DesignObject) => st().doc.objects.some((x) => x.id === o.id && JSON.stringify(x) === JSON.stringify(o));

(async () => {
  for (const lang of ["it", "en"] as const) {
    setLanguage(lang);
    const bow = shape("bow", EVEN);
    start([bow]);
    await divideSelection();
    check(has(bow) && st().doc.objects.length === 1 && st().past.length === 0 && said().join() === t("core.divide.keptOne"), `fv.1 ${lang}: alone, as it was, said, no undo step`);
    for (const [name, other] of [["apart", box("sq", 40, 0, 9)], ["over it", box("sq", 5, 5, 9)]] as const) {
      start([bow, other]);
      await divideSelection();
      check(has(bow) && !st().doc.objects.some((o) => o.id === "sq") && st().doc.objects.length === 2, `fv.1 ${lang}: with a shape ${name}: it stays, the other is divided`);
      check(said().join("|") === [tf("filum.messaggi.divided_into_length_shapes", { length: 1 }), t("core.divide.keptOne")].join("|"), `fv.1 ${lang}: with a shape ${name}: both said (${said().join(" | ")})`);
    }
    start([bow, shape("bow2", EVEN, 30)]);
    await divideSelection();
    check(st().doc.objects.length === 2 && said().join() === t("core.divide.kept", { n: 2 }), `fv.1 ${lang}: two of them (${said().join()})`);
  }

  const bow = shape("bow", UNEVEN);
  start([bow]);
  await divideSelection();
  check(st().doc.objects.length === 2 && said().length === 1, "fv.2 not symmetric, alone: two pieces");
  start([bow, box("sq", 40, 0, 9)]);
  await divideSelection();
  check(st().doc.objects.length === 3 && !has(bow) && said().length === 1, "fv.2 not symmetric, with a shape: two pieces and one");

  const under = box("under", 5, 5, 5);
  start([under, box("over", 0, 0, 20)]);
  await divideSelection();
  check(has(under) && said().includes(t("core.divide.keptOne")), "fv.3 all under another: it stays, said");

  for (const op of ["unite", "minusFront", "intersect", "exclude"] as ShapeOp[]) {
    for (const [name, sel] of [["commands", ["bow", "sq"]], ["undergoes", ["sq", "bow"]]] as const) {
      const objects = [shape("bow", EVEN), box("sq", 5, 5, 9)];
      start(objects, [...sel]);
      const before = st().doc;
      await shapeOp(op);
      check(st().doc === before && st().past.length === 0 && said().join() === t("m.forme.noArea"), `fv.4 ${op}, the symmetric one ${name}: nothing changes, the reason said (${said().join()})`);
      start([bow, box("sq", 5, 5, 9)], [...sel]);
      await shapeOp(op);
      check(st().past.length === 1 && !said().length && st().doc.objects.length > 0, `fv.4 ${op}, the other one ${name}: done`);
    }
  }
  done("Combine shapes: none vanishes");
})();
