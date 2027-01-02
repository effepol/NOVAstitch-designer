// Rifiniture della riga fissa (rev 2338, richieste del decisore sulla build .1):
//   rf.1 «comanda» / «subisce» only with two shapes or more selected AND while the pointer (or the keyboard focus)
//        is on an operation between shapes; gone when it leaves;
//   rf.2 the row's shape buttons tell it (pointer in/out, focus in/out);
//   rf.3 «Sposta» in row 1: X and Y in mm and the button, off with nothing selected;
//   rf.4 it moves the selection by X, Y mm (Y down, as the rulers), locked objects stay, one undo step.

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { useStore, emptyDoc } from "../../store";
import type { StitchDocument } from "../../types";
import { canvasLayers } from "../core/registry";
import { setLanguage, t } from "../core/i18n";
import { registerFormeUi } from "./formeUi";
import { FixedBar, moveBy, setMoveXY } from "./FixedBar";
import { hoveredButton, setHoveredButton } from "./rigaHover";
import { shape } from "./fixtures";
import "./texts";

setLanguage("it");
registerFormeUi();
const doc: StitchDocument = { ...emptyDoc(), objects: [shape("A", [[[10, 10], [30, 10], [30, 30], [10, 30]]]), shape("B", [[[20, 20], [40, 20], [40, 40], [20, 40]]])] };
useStore.setState({ doc, selection: ["A", "B"], tool: "select", past: [] });
const roles = canvasLayers().find((l) => l.id === "m.forme.roles")!;

check(roles.visible!() === false, "rf.1 two shapes, pointer elsewhere: no words");
setHoveredButton("m.forme.unite");
check(roles.visible!() === true, "rf.1 pointer on Unisci: the words");
setHoveredButton("m.forme.swap");
check(roles.visible!() === true, "rf.1 pointer on Scambia: the words");
setHoveredButton("x.other");
check(roles.visible!() === false, "rf.1 another module's button: no words");
setHoveredButton(null);
check(roles.visible!() === false && hoveredButton() === null, "rf.1 pointer gone: no words");
useStore.setState({ selection: ["A"] });
setHoveredButton("m.forme.unite");
check(roles.visible!() === false, "rf.1 one shape: no words even on Unisci");
setHoveredButton(null);

const src = readFileSync("src/nova/satin-tools/FixedBar.tsx", "utf8");
const shapeBtn = src.slice(src.indexOf("function ShapeBtn"), src.indexOf("export function FixedBar"));
check(["onMouseEnter", "onMouseLeave", "onFocus", "onBlur"].every((k) => shapeBtn.includes(k)) && shapeBtn.includes("setHoveredButton("), "rf.2 the shape buttons tell pointer and focus");

const moveBtn = (html: string) => html.match(new RegExp(`<button[^>]*aria-label="${t("m.riga.move").replace(/[()]/g, "\\$&")}"[^>]*>`))?.[0] ?? "";
useStore.setState({ selection: [] });
let h = renderToStaticMarkup(createElement(FixedBar));
check(!!moveBtn(h) && /disabled=""/.test(moveBtn(h)) && h.includes(t("m.riga.move_x")) && h.includes(t("m.riga.move_y")) && src.includes('unit: t("m.riga.mm")'), "rf.3 Sposta with X and Y in mm (module m's word, rule i.3), off with nothing selected");
useStore.setState({ selection: ["A"] });
h = renderToStaticMarkup(createElement(FixedBar));
check(!!moveBtn(h) && !/disabled=""/.test(moveBtn(h)), "rf.3 on with one object");

const first = (id: string) => useStore.getState().doc.objects.find((o) => o.id === id)!.paths[0].nodes[0].p;
useStore.setState({ doc: { ...doc, objects: [doc.objects[0], { ...doc.objects[1], locked: true }] }, selection: ["A", "B"], past: [] });
setMoveXY(5, -2.5);
moveBy();
check(first("A").join() === "15,7.5" && first("B").join() === "20,20", `rf.4 A moved by 5, −2,5 mm, B locked stays (${first("A")} / ${first("B")})`);
check(useStore.getState().past.length === 1, "rf.4 one undo step");

done("rifiniture");
