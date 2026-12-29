// Filum sections hidden by a module (the human decision-maker, 04/12; module j first: foam and free edge).
// A module declares, for an object, which of Filum's sections of the properties panel to hide
// (registerHiddenSections); a hidden section is not shown, the object's values do not change;
// with no hook registered the panel is exactly as today.

import { check, done } from "./testkit";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { emptyDoc, useStore } from "../../store";
import type { DesignObject, StitchDocument, StitchParams, SubPath, Vec2 } from "../../types";
import { defaultApplique, defaultFill, defaultSatin } from "../../lib/geometry";
import { FILUM_SECTIONS, hiddenSectionsFor, registerHiddenSections } from "./registry";
import { PropertiesPanel } from "../../components/Dock";
import { t } from "../i18n/filum";
import { readFileSync } from "node:fs";
import path from "node:path";

const line: SubPath[] = [{ closed: false, nodes: [{ p: [0, 0] as Vec2 }, { p: [30, 0] as Vec2 }] }];
const ring: SubPath[] = [{ closed: true, nodes: ([[0, 0], [20, 0], [20, 20], [0, 20]] as Vec2[]).map((p) => ({ p })) }];
const obj = (id: string, paths: SubPath[], stitch: StitchParams): DesignObject => ({ id, name: id, thread: "T1", visible: true, locked: false, paths, stitch, trimAfter: false, stopAfter: false });
const doc: StitchDocument = {
  ...emptyDoc(),
  threads: [{ id: "T1", name: "Rosso", color: "#cc0000", brand: "", code: "" }],
  objects: [obj("S1", line, { type: "satin", ...defaultSatin() }), obj("S2", line, { type: "satin", ...defaultSatin() }), obj("F", ring, { type: "fill", ...defaultFill() }), obj("A", ring, { type: "applique", ...defaultApplique() })],
};
const show = (ids: string[]) => {
  useStore.setState({ doc, selection: ids });
  Object.assign(useStore.getInitialState(), { doc, selection: ids });
  return renderToStaticMarkup(createElement(PropertiesPanel));
};
const has = (html: string, title: string) => html.includes(`data-section="${title}"`);
const UNDERLAY = t("filum.pannelli.underlay");
const TACKDOWN = t("filum.pannelli.n2_tack_down");
const ids = ["S1", "S2", "F", "A"];
const before = Object.fromEntries(ids.map((id) => [id, show([id])]));
check(has(before.S1, UNDERLAY) && has(before.S2, UNDERLAY) && has(before.A, TACKDOWN), "today: the satins show Underlay, the appliqué «2 · Tack down»");

// the stable names
check(FILUM_SECTIONS.includes("satinUnderlay") && FILUM_SECTIONS.includes("tackdown"), "the sections needed now have a stable name: satinUnderlay, tackdown");
const dock = readFileSync(path.join(process.cwd(), "src", "components", "Dock.tsx"), "utf8") + readFileSync(path.join(process.cwd(), "src", "components", "CommandsSection.tsx"), "utf8");
check(/<Section name="satinUnderlay" title=\{t\("filum\.pannelli\.underlay"\)\}>/.test(dock) && /<Section name="tackdown" title=\{t\("filum\.pannelli\.n2_tack_down"\)\}>/.test(dock), "satinUnderlay is the satin's Underlay, tackdown the appliqué's «2 · Tack down»");
const named = [...dock.matchAll(/name="([a-zA-Z]+)"/g)].map((m) => m[1]).concat("elementInfo");
check(FILUM_SECTIONS.every((n) => named.includes(n)), `every name is on its section (${FILUM_SECTIONS.join(", ")})`);

// a test module hides satinUnderlay for S1 only, tackdown for the appliqué
const seen = JSON.stringify(doc);
const off = registerHiddenSections({ id: "x.hide", module: "x", sections: (o) => (o.id === "S1" ? ["satinUnderlay"] : o.id === "A" ? ["tackdown"] : []) });
const s1 = show(["S1"]);
const s2 = show(["S2"]);
check(!has(s1, UNDERLAY), "the module's object: no Underlay section");
check(has(s2, UNDERLAY) && s2 === before.S2, "another satin: Underlay as before (the whole panel identical)");
check(has(s1, t("filum.pannelli.stitch_options")) && has(s1, t("filum.pannelli.transform")), "the object's other sections stay");
check(!has(show(["A"]), TACKDOWN) && has(show(["A"]), t("filum.pannelli.n3_cover")), "the appliqué: no «2 · Tack down», «3 · Cover» stays");
check(show(["F"]) === before.F, "a fill: identical");
check(JSON.stringify(useStore.getState().doc) === seen, "the object's values do not change");

// the bare function, as in the decision; several objects; a failing module
const offFn = registerHiddenSections((o) => (o.id === "S2" ? ["satinUnderlay", "nonexistent"] : []));
check(!has(show(["S2"]), UNDERLAY), "registerHiddenSections((o) => [...]) works too");
check([...hiddenSectionsFor(doc.objects.slice(0, 2))].join() === "satinUnderlay" && hiddenSectionsFor(doc.objects.slice(0, 3)).size === 0, "with several objects: hidden only if hidden for each (unknown names ignored)");
offFn();
const err = console.error;
console.error = () => {};
const offBad = registerHiddenSections({ id: "x.bad", module: "x", sections: () => { throw new Error("broken"); } });
check(show(["S2"]) === before.S2 && !has(show(["S1"]), UNDERLAY), "a module that fails hides nothing (the others still do)");
offBad();
console.error = err;

off();
check(ids.every((id) => show([id]) === before[id]), "no hook registered: every panel exactly as today");
check(hiddenSectionsFor(doc.objects).size === 0, "…and nothing hidden");

done("sezioni di Filum nascoste da un modulo");
