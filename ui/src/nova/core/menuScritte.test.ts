// The lettering's tools in the Tools menu (il decisore umano, 04/12, correzioni della build 0.3.0-3):
// after Lettering come «Testo su tracciato», «Scritte in serie» and «Caratteri da ricamo».

import { check, done } from "./testkit";
import { emptyDoc, useStore } from "../../store";
import type { DesignObject, StitchDocument } from "../../types";
import { defaultRunning } from "../../lib/geometry";
import { buildMenus, type MenuItem } from "../../components/menuModel";
import { t } from "../i18n/filum";

type Item = Exclude<MenuItem, string>;
const tools = () => buildMenus().Tools as MenuItem[];
const labels = () => tools().map((m) => (typeof m === "string" ? m : m.label));
const item = (label: string) => tools().find((m): m is Item => typeof m !== "string" && m.label === label)!;

const ON_PATH = t("filum.barre.text_on_path");
const BATCH = t("filum.pannelli.batch_lettering");
const FONTS = t("filum.finestre.embroidery_fonts");

useStore.setState({ doc: emptyDoc(), selection: [] });
const L = labels();
const at = L.indexOf(t("filum.menu.lettering"));
check(at >= 0 && L[at + 1] === ON_PATH && L[at + 2] === BATCH && L[at + 3] === FONTS, `after Lettering: ${ON_PATH}, ${BATCH}, ${FONTS}`);
check(item(ON_PATH).hint === t("filum.barre.lay_the_lettering_along_the"), "text on path: the bar button's hint");

// enabled as in the panel and the bar
check(item(ON_PATH).disabled === true && item(BATCH).disabled === true && !item(FONTS).disabled, "nothing selected: text on path and batch lettering off, the fonts window on");
const base = { thread: "T1", visible: true, locked: false, trimAfter: false, stopAfter: false, paths: [{ closed: false, nodes: [{ p: [0, 0] as [number, number] }, { p: [20, 0] as [number, number] }] }], stitch: { type: "running" as const, ...defaultRunning() } };
const letter: DesignObject = { ...base, id: "L1", name: "A", text: { group: "g1" } as DesignObject["text"] };
const curve: DesignObject = { ...base, id: "P1", name: "path" };
const doc: StitchDocument = { ...emptyDoc(), threads: [{ id: "T1", name: "a", color: "#000000", brand: "", code: "" }], objects: [letter, curve] };
useStore.setState({ doc, selection: ["L1"] });
check(item(BATCH).disabled === false && item(ON_PATH).disabled === true, "a lettering selected: batch lettering on; text on path still needs a line");
useStore.setState({ selection: ["L1", "P1"] });
check(item(ON_PATH).disabled === false, "a lettering and a line: text on path on");

// what they do
useStore.setState({ dialog: null, selection: [] });
item(FONTS).run?.();
check(useStore.getState().dialog === "fonts", "«Caratteri da ricamo» opens the font window");
useStore.setState({ doc, selection: ["L1"], inspectorTab: "design", layout: { ...useStore.getState().layout, showInspector: false } });
item(BATCH).run?.();
check(useStore.getState().layout.showInspector && useStore.getState().inspectorTab === "selection", "«Scritte in serie» shows the lettering's properties (at its section)");

done("strumenti delle scritte nel menu Strumenti");
