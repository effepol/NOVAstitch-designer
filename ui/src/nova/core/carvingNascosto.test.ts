// The tatami's «Carving» row can be hidden by a module (the human decision-maker, 05/12, «Carving nelle Varietà e
// carving da file»: module n moves the carvings to its Varieties panel). It has the stable name "carving"
// (FILUM_SECTIONS) like Filum's sections; with no hook the panel is exactly as today.

import { check, done } from "./testkit";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import path from "node:path";
import { emptyDoc, useStore } from "../../store";
import type { DesignObject, StitchDocument, SubPath, Vec2 } from "../../types";
import { defaultFill } from "../../lib/geometry";
import { FILUM_SECTIONS, registerHiddenSections } from "./registry";
import { PropertiesPanel } from "../../components/Dock";
import { t } from "../i18n/filum";

const ring: SubPath[] = [{ closed: true, nodes: ([[0, 0], [20, 0], [20, 20], [0, 20]] as Vec2[]).map((p) => ({ p })) }];
const fill = (id: string, carve?: string): DesignObject => ({ id, name: id, thread: "T1", visible: true, locked: false, paths: ring, stitch: { type: "fill", ...defaultFill(), method: "tatami", ...(carve ? { carve, carveSize: 6 } : {}) }, trimAfter: false, stopAfter: false }) as DesignObject;
const doc: StitchDocument = { ...emptyDoc(), threads: [{ id: "T1", name: "Rosso", color: "#cc0000", brand: "", code: "" }], objects: [fill("F1", "diamonds"), fill("F2")] };
const show = (id: string) => {
  useStore.setState({ doc, selection: [id] });
  Object.assign(useStore.getInitialState(), { doc, selection: [id] });
  return renderToStaticMarkup(createElement(PropertiesPanel));
};
const CARVING = `<label>${t("filum.pannelli.carving")}</label>`;
const before = { F1: show("F1"), F2: show("F2") };
check(before.F1.includes(CARVING) && before.F2.includes(CARVING), "today: a tatami shows the «Carving» row");

check(FILUM_SECTIONS.includes("carving"), "«carving» is one of the stable names");
const dock = readFileSync(path.join(process.cwd(), "src", "components", "Dock.tsx"), "utf8");
check(/<Row name="carving" label=\{t\("filum\.pannelli\.carving"\)\}/.test(dock), "on the tatami's Carving row (Dock.tsx)");

const seen = JSON.stringify(doc);
const off = registerHiddenSections({ id: "n.carving", module: "n", sections: (o) => (o.id === "F1" ? ["carving"] : []) });
const f1 = show("F1");
check(!f1.includes(CARVING) && !f1.includes(t("filum.pannelli.diamonds")), "hidden for the module's object: no Carving row (nor its size)");
check(f1.includes(t("filum.pannelli.stitch_options")) && f1.includes(`<label>${t("filum.pannelli.angle")}</label>`), "the other rows of the stitch stay");
check(show("F2") === before.F2, "another tatami: identical");
check(JSON.stringify(useStore.getState().doc) === seen, "the object's carving is kept (only not shown)");
off();
check(show("F1") === before.F1 && show("F2") === before.F2, "no hook registered: the panel exactly as today");

done("carving nascondibile");
