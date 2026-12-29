// Build 0.3.0-3, points 5–6 (the human decision-maker, 04/12): Filum's sections that do
// nothing for module j's objects are hidden through module 0's hook (#206):
// «Sottopunto» for a satin over foam, «2 · Fissaggio» for a free-edge appliqué.
// That the engine really ignores them: cargo test,
// foam.rs which_underlay_fields_the_foam_reads, applique.rs free_edge_reads_none_of_the_tackdown_fields.

import { check, done } from "../core/testkit";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { emptyDoc, useStore } from "../../store";
import { defaultApplique, defaultSatin, rectPath } from "../../lib/geometry";
import { setLanguage, t } from "../core/i18n";
import type { DesignObject, StitchDocument, StitchParams } from "../../types";
import { PropertiesPanel } from "../../components/Dock";
import { installStitch3d } from "./install";
import { defaultFoam } from "./foam";

const line = { closed: false, nodes: [{ p: [0, 0] as [number, number] }, { p: [30, 0] as [number, number] }] };
const obj = (id: string, stitch: StitchParams, paths: DesignObject["paths"] = [line]): DesignObject => ({ id, name: id, thread: "T1", visible: true, locked: false, paths, stitch, trimAfter: false, stopAfter: false });
const satin = obj("S", { type: "satin", ...defaultSatin() });
const foam = obj("F", { type: "satin", ...defaultSatin(), foam: defaultFoam() });
const app = obj("A", { type: "applique", ...defaultApplique() }, [rectPath(0, 10, 30, 30)]);
const free = obj("E", { type: "applique", ...defaultApplique(), freeEdge: true }, [rectPath(0, 10, 30, 30)]);
const doc: StitchDocument = { ...emptyDoc(), threads: [{ id: "T1", name: "Rosso", color: "#cc0000", brand: "", code: "" }], objects: [satin, foam, app, free] };
const show = (ids: string[]) => {
  useStore.setState({ doc, selection: ids });
  Object.assign(useStore.getInitialState(), { doc, selection: ids });
  return renderToStaticMarkup(createElement(PropertiesPanel));
};
setLanguage("it");
const has = (html: string, title: string) => html.includes(`data-section="${title}"`);
const UNDERLAY = t("filum.pannelli.underlay");
const TACKDOWN = t("filum.pannelli.n2_tack_down");
const COVER = t("filum.pannelli.n3_cover");

const off = installStitch3d();
const seen = JSON.stringify(doc);
check(has(show(["S"]), UNDERLAY), "satin normale: «Sottopunto» c'è");
const f = show(["F"]);
check(!has(f, UNDERLAY), "satin con la schiuma: «Sottopunto» nascosta");
check(f.includes('data-nova-anchor="j.foam.contourInset"') && f.includes('data-nova-anchor="j.foam.runLength"') && f.includes('data-nova-anchor="j.foam.centreWalk"'), "le misure che la schiuma usa restano, nella sezione «Schiuma 3D»");
check(f.includes('data-nova-anchor="j.foam.on"'), "e l'interruttore per togliere la schiuma");
check(has(show(["A"]), TACKDOWN), "appliqué normale: «2 · Fissaggio» c'è");
const e = show(["E"]);
check(!has(e, TACKDOWN) && has(e, COVER), "bordo libero: «2 · Fissaggio» nascosta, «3 · Copertura» resta");
check(has(show(["S", "F"]), UNDERLAY), "satin normale e satin con schiuma insieme: «Sottopunto» resta (serve al primo)");
check(JSON.stringify(useStore.getState().doc) === seen, "i valori degli oggetti non cambiano");
off();
check(has(show(["F"]), UNDERLAY) && has(show(["E"]), TACKDOWN), "install() si può togliere: le sezioni tornano");

done("j sezioni nascoste");
