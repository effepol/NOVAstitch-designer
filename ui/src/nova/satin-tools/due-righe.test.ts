// Due righe fisse in alto (rev 2329, 2333, 2336, 2338; proposta approvata dal decisore con «solo simboli»):
// row 1, always there: align, mirror, centre in hoop and the operations between shapes, as symbols only (no words);
// off when the selection cannot use them. Row 2: today's context bar, without those buttons.
//   dr.1 nothing selected: row 1 is there, every button off; the shape buttons have no words, a tooltip and a name;
//   dr.2 one object: align, mirror, centre on; the shape buttons off;
//   dr.3 two objects: all on; row 2 keeps the count, Convert and the stitch types, without align and shape buttons;
//   dr.4 a drawing tool (pen): row 1 still there, off; row 2 the pen's options;
//   dr.5 the window: row 1 between the title bar and the context bar (App.tsx), one more fixed row in the grid.

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { useStore, emptyDoc } from "../../store";
import type { StitchDocument } from "../../types";
import { setLanguage, t } from "../core/i18n";
import { t as filumT } from "../i18n/filum";
import { registerFormeUi } from "./formeUi";
import { FixedBar } from "./FixedBar";
import { shape } from "./fixtures";
import "./texts";

setLanguage("it");
const off = registerFormeUi();
const doc: StitchDocument = { ...emptyDoc(), objects: [shape("A", [[[10, 10], [30, 10], [30, 30], [10, 30]]]), shape("B", [[[20, 20], [40, 20], [40, 40], [20, 40]]])] };
const row1 = () => renderToStaticMarkup(createElement(FixedBar));
// row 2 is Filum's ContextBar, whose hooks read the store's first state when drawn outside the window: read from its source
const bars = readFileSync("src/components/Bars.tsx", "utf8");
const multi = bars.slice(bars.indexOf("if (sel.length > 1)"), bars.indexOf("const o = sel[0];"));
const OPS = ["unite", "minusFront", "intersect", "exclude", "swap"];
const opButtons = (html: string) => OPS.map((op) => html.match(new RegExp(`<button[^>]*aria-label="${t(`m.forme.${op}`)}"[^>]*>(.*?)</button>`)));
const words = (inner: string) => inner.replace(/<[^>]*>/g, "").trim();
// the first button of row 1: align left edges
const alignOff = (html: string) => /disabled=""/.test(html.match(/<button[^>]*>/)?.[0] ?? "");

useStore.setState({ doc, selection: [], tool: "select" });
let h = row1();
let ops = opButtons(h);
check(h.includes(filumT("filum.pannelli.align_left_hoop")) && alignOff(h), "dr.1 nothing selected: align, mirror, centre there and off");
check(ops.every((m) => !!m && /disabled=""/.test(m[0]) && words(m[1]) === "" && /title="/.test(m[0])), `dr.1 the five shape buttons there, off, symbols only with a tooltip (${ops.map((m) => (m ? words(m[1]) || "∅" : "missing")).join(" ")})`);

useStore.setState({ selection: ["A"] });
h = row1();
ops = opButtons(h);
check(!alignOff(h) && h.includes(filumT("filum.pannelli.mirror_h")), "dr.2 one object: align, mirror, centre on");
check(ops.every((m) => !!m && /disabled=""/.test(m[0])), "dr.2 one object: the shape buttons off");

useStore.setState({ selection: ["A", "B"] });
h = row1();
ops = opButtons(h);
check(!alignOff(h) && ops.every((m) => !!m && !/disabled=""/.test(m[0])), "dr.3 two objects: everything on");
check(multi.includes("filum.barre.sel_objects_selected") && multi.includes("<ConvertMenuButton") && multi.includes("filum.barre.stitch_type"), "dr.3 row 2: the count, Convert and the stitch types");
check(!/<ArrangeButtons|selectionBarButtons\(\)/.test(bars), "dr.3 row 2: no align, mirror or shape buttons any more");

useStore.setState({ selection: [], tool: "pen" });
h = row1();
check(alignOff(h) && opButtons(h).every((m) => !!m && /disabled=""/.test(m[0])), "dr.4 the pen: row 1 there, off");
check(/if \(tool === "pen" \|\| tool === "curve" \|\| tool === "freehand" \|\| tool === "satin"\) return <ToolOptionsBar tool=\{tool\} \/>;/.test(bars), "dr.4 the pen: row 2 its options, as before");
useStore.setState({ tool: "select" });

const app = readFileSync("src/App.tsx", "utf8");
const bar = bars.slice(bars.indexOf("export function ContextBar()"), bars.indexOf("function ContextRow()"));
const css = readFileSync("src/styles.css", "utf8");
check(/<TitleBar \/>[\s\S]*<ModeBarSlot \/>\s*<ContextBar \/>/.test(app) && /<FixedBar \/>\s*<ContextRow \/>/.test(bar), "dr.5 the context bar draws row 1 then row 2, after the title bar and a module's mode bar (App.tsx as before)");
check(/\.app \{\s*display: grid;\s*(\/\*[^*]*\*\/\s*)?grid-template-rows: 32px 38px 32px 32px minmax\(0, 1fr\) auto;/.test(css) && /\.app\.nova-with-mode-bar \{\s*grid-template-rows: 32px 38px auto 32px 32px minmax\(0, 1fr\) auto;/.test(css), "dr.5 the grid: one more fixed row of 32 px (with and without a mode bar)");

off();
done("due righe fisse in alto");
