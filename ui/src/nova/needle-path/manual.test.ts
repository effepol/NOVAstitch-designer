// Module d — the «Manual» drawing tool (the human decision-maker, 02/12): tests d.m1–d.m5,
// driving the registered tool as the canvas does (pointer and keys through
// module 0's registry) and exporting the design with Filum's engine.

import { check, done } from "../core/testkit";
import { useStore, emptyDoc } from "../../store";
import { activateDrawingTool, drawingTool, drawingToolHint, railTools, toolKey, toolPointer, type LayerInfo } from "../core/registry";
import { moduleIssues } from "../core/issueChecks";
import { setLanguage, t } from "../core/i18n";
import type { StitchDocument, Vec2 } from "../../types";
import { exportDst } from "../sequence/dst";
import { installManual } from "./manualInstall";
import { DST_MAX_MM, longSegments } from "./manual";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { toolForKey } from "../core/registry";
import { ToolRail } from "../../components/Bars";
import { readFileSync } from "node:fs";
import path from "node:path";
import { setFilumShortcuts } from "../core/shortcuts";
import { installShortcutSource, shortcutGroupsShown } from "../worksheet/shortcuts";

const off = installManual();
const s = () => useStore.getState();
const ID = "d.manual";
const click = (p: Vec2, button: 0 | 2 = 0) => {
  toolPointer(ID, { kind: "down", p, button, shift: false, alt: false, ctrl: false, scale: 4 });
  toolPointer(ID, { kind: "up", p, button, shift: false, alt: false, ctrl: false, scale: 4 });
};
const key = (k: "Enter" | "Escape" | "Backspace") => toolKey(ID, k);
const manuals = () => s().doc.objects.filter((o) => o.stitch.type === "manual");
const start = () => {
  const d: StitchDocument = {
    ...emptyDoc(),
    threads: [
      { id: "t1", name: "Rosso", color: "#cc0000", brand: "", code: "" },
      { id: "t2", name: "Blu", color: "#0033cc", brand: "", code: "" },
    ],
  };
  s().setDoc(d);
  useStore.setState({ activeThread: "t2" });
  activateDrawingTool("select");
  activateDrawingTool(ID);
};

// ---- the tool in the rail
const tool = drawingTool(ID);
check(!!tool && tool.module === "d", "the «Manual» tool is registered by module d");
// module m's two tools sit after Filum's «guides» with order 1 and 2: this one comes after them
check(tool?.after === "guides" && (tool.order ?? 0) > 2 && (railTools().after.get("guides") ?? []).some((x) => x.id === ID), `in the rail after «guides», after the two-rail satin and «Split and direct» (order ${tool?.order})`);
setLanguage("it");
check(t(tool!.label) === "Manuale" && drawingToolHint(ID) === "Clic: un punto · Backspace: togli l'ultimo · Invio: conferma · Esc: annulla", `the name and the canvas label in Italian (${t(tool!.label)} · ${drawingToolHint(ID)})`);
setLanguage("en");
check(t(tool!.label) === "Manual" && drawingToolHint(ID) === "Click: a point · Backspace: remove the last · Enter: confirm · Esc: cancel", `and in English (${t(tool!.label)} · ${drawingToolHint(ID)})`);

// ---- d.m1: three clicks + Enter = a manual object with three nodes where clicked, in the active colour, one undo step
start();
const P: Vec2[] = [
  [20, 20],
  [25.3, 22.1],
  [29.8, 30.4],
];
const past0 = s().past.length;
for (const p of P) click(p);
check(manuals().length === 0, "d.m1 nothing is created before Enter");
check(key("Enter"), "d.m1 Enter is taken by the tool");
const o = manuals()[0];
check(manuals().length === 1 && o.paths.length === 1, "d.m1 one manual object");
check(!!o && o.paths[0].nodes.length === 3 && o.paths[0].nodes.every((n, i) => n.p[0] === P[i][0] && n.p[1] === P[i][1] && !n.i && !n.o), `d.m1 three nodes, straight, where clicked (${o?.paths[0].nodes.map((n) => n.p.join(",")).join(" | ")})`);
check(o?.stitch.type === "manual" && !(o.stitch as { maxLength?: number }).maxLength, "d.m1 stitch { type: manual }, no splitting (maxLength 0)");
check(o?.thread === "t2", "d.m1 the thread is the active colour");
check(s().past.length === past0 + 1, "d.m1 one undo step");
check(s().selection.join() === o?.id, "d.m1 the new object is selected");
s().undo();
check(manuals().length === 0, "d.m1 Undo takes it away at once");

// a right click adds nothing; a second Enter right after does nothing more
start();
click([10, 10], 2);
key("Enter");
check(manuals().length === 0, "d.m1 a right click is not a penetration");

// fewer than 2 points: Enter creates nothing
start();
click([10, 10]);
key("Enter");
check(manuals().length === 0, "d.m1 one point + Enter: nothing created");

// ---- d.m2: Backspace removes the last
start();
click([10, 10]);
click([14, 10]);
click([99, 99]);
check(key("Backspace"), "d.m2 Backspace is taken while there are points");
click([18, 12]);
key("Enter");
check(manuals()[0]?.paths[0].nodes.map((n) => n.p.join(",")).join(" ") === "10,10 14,10 18,12", `d.m2 Backspace removed the last point (${manuals()[0]?.paths[0].nodes.map((n) => n.p.join(",")).join(" ")})`);
start();
check(!key("Backspace"), "d.m2 with no points Backspace is left to Filum");

// ---- d.m3: Esc creates nothing
start();
const n0 = s().doc.objects.length;
const pastEsc = s().past.length;
click([10, 10]);
click([15, 10]);
check(key("Escape"), "d.m3 Esc is taken while drawing");
key("Enter");
check(s().doc.objects.length === n0 && s().past.length === pastEsc, "d.m3 Esc: nothing created, no undo step");
check(!key("Escape"), "d.m3 with nothing drawn Esc is left to Filum (back to the select tool)");
// leaving the tool drops a half-drawn shape too
click([10, 10]);
click([15, 10]);
activateDrawingTool("select");
activateDrawingTool(ID);
key("Enter");
check(s().doc.objects.length === n0, "d.m3 leaving the tool drops what was drawn");

// ---- d.m4: the DST has exactly those penetrations
start();
const Q: Vec2[] = [
  [30, 30],
  [33.4, 31.2],
  [40.1, 35.7],
  [41, 46.5],
  [35.2, 44.9],
];
for (const p of Q) click(p);
key("Enter");
const dst = exportDst(s().doc).filter((r) => r.kind === "stitch");
// The DST places the design by its own origin and rounds each absolute position
// to 0.1 mm: every penetration is the click plus one shift f, rounded. So, axis
// by axis, dst − 10·click lies within one unit for all of them (|err| ≤ 0.5 each).
const spread = (axis: 0 | 1) => {
  const r = dst.map((d, i) => (axis ? d.y : d.x) - 10 * Q[i][axis]);
  return Math.max(...r) - Math.min(...r);
};
check(dst.length === Q.length, `d.m4 the DST has as many penetrations as clicks, no more (${dst.length} of ${Q.length})`);
check(dst.length === Q.length && spread(0) <= 1 + 1e-9 && spread(1) <= 1 + 1e-9, `d.m4 each DST penetration is its click, to the DST's 0.1 mm (spread x ${spread(0).toFixed(2)}, y ${spread(1).toFixed(2)} units)`);

// ---- d.m5: a stitch over 12.1 mm: a warning on the stitch and in Issues
check(DST_MAX_MM === 12.1, "d.m5 the DST's longest stitch: 12.1 mm");
check(longSegments([[0, 0], [12.1, 0], [12.1, 12.2], [12.1, 13]]).map((l) => l.index).join() === "1", "d.m5 only stitches over 12.1 mm are long (12.1 exactly is fine)");
start();
const L: Vec2[] = [
  [10, 10],
  [20, 10],
  [20, 25],
  [22, 25],
];
for (const p of L) click(p);
// on the stitch, while drawing: the preview marks it
const ops: string[] = [];
const ctx = new Proxy(
  { canvas: {} },
  {
    get: (target: Record<string, unknown>, k: string) =>
      k in target ? target[k] : typeof k === "string" && /^(measureText)$/.test(k) ? () => ({ width: 10 }) : (...a: unknown[]) => void ops.push(`${k}(${a.map((x) => (typeof x === "number" ? +x.toFixed(2) : String(x))).join(",")})`),
    set: (target: Record<string, unknown>, k: string, v: unknown) => {
      target[k] = v;
      if (k === "strokeStyle" || k === "fillStyle") ops.push(`${k}=${String(v)}`);
      return true;
    },
  },
) as unknown as CanvasRenderingContext2D;
const info: LayerInfo = { scale: 4, ox: 0, oy: 0, mode: "vector" };
tool!.drawPreview!(ctx, info);
const texts = ops.filter((x) => x.startsWith("fillText("));
setLanguage("it");
ops.length = 0;
tool!.drawPreview!(ctx, info);
const textsIt = ops.filter((x) => x.startsWith("fillText("));
check(texts.length === 1 && /15\.0 mm/.test(texts[0]) && textsIt.length === 1 && /15,0 mm/.test(textsIt[0]), `d.m5 while drawing, the long stitch carries its warning (${textsIt.join(" ")})`);
check(ops.includes("strokeStyle=#0033cc") && ops.some((x) => x.startsWith("strokeStyle=") && x !== "strokeStyle=#0033cc"), "d.m5 the preview draws in the active colour, the long stitch in the warning colour");
key("Enter");
const made = manuals()[0];
const issues = moduleIssues(s().doc, null).filter((i) => i.objId === made.id);
check(issues.length === 1 && issues[0].level === "warning" && issues[0].at[0] === 20 && issues[0].at[1] === 17.5, `d.m5 in Issues: one warning, on that stitch (${issues.map((i) => `${i.title} · ${i.detail} @ ${i.at.join(",")}`).join(" | ")})`);
check(issues.every((i) => i.title === t("d.manual.issue.title") && i.detail.includes("15,0")), "d.m5 the warning's text comes from module d's catalog");
// what the warning says: on export the long stitch is split, the needle goes in where nobody clicked
const longDst = exportDst(s().doc).filter((r) => r.kind === "stitch").length;
check(longDst > L.length, `d.m5 the DST splits the long stitch: more penetrations than clicks (${longDst} for ${L.length} clicks)`);
// a design without long stitches: no warning
start();
for (const p of Q) click(p);
key("Enter");
check(moduleIssues(s().doc, null).filter((i) => i.id.startsWith("d.")).length === 0, "d.m5 no warning when every stitch is within 12.1 mm");

// ---- d.m6: the key N (contract, «Tasti rapidi degli strumenti dei moduli», 03/12)
check(tool?.key === "N" && toolForKey("n")?.id === ID && toolForKey("N")?.id === ID, `d.m6 N picks the «Manual» tool (key ${tool?.key})`);
useStore.setState({ tool: "select" as never });
s().setTool(toolForKey("n")!.id as never);
check(s().tool === ID, `d.m6 N activates the tool as App.tsx does (${s().tool})`);
// Filum's window: no row of its own is the key N (its rows read from Dialogs.tsx, which does not load in node)
const dialogs = readFileSync(path.join(process.cwd(), "src", "components", "Dialogs.tsx"), "utf8");
const filumKeys = [...dialogs.matchAll(/^\s*\["([^"]+)", t\("filum\.finestre\./gm)].map((m) => m[1]);
check(filumKeys.length > 20 && !filumKeys.some((k) => k.split(/\s*\/\s*/).includes("N")), `d.m6 none of Filum's ${filumKeys.length} rows is the key N`);
setFilumShortcuts(() => [
  { group: "Everywhere", rows: [["Ctrl+N / Ctrl+O / Ctrl+S", "New · open · save"]] },
  { group: "Tools", rows: [["P / F / S", "Pen · running stitch · freehand · satin"]] },
]);
for (const lang of ["it", "en"] as const) {
  setLanguage(lang);
  const rail = renderToStaticMarkup(createElement(ToolRail));
  const name = t("d.manual.tool");
  check((rail.match(/\(N\)/g) ?? []).length === 1 && rail.includes(`title="${name} (N)"`), `d.m6 the button's tooltip shows N once (${lang}: «${name} (N)»)`);
  const offSource = installShortcutSource();
  const rows = shortcutGroupsShown(lang).flatMap((g) => g.rows);
  offSource();
  const withN = rows.filter((r) => r[0] === "N");
  check(withN.length === 1 && withN[0][1] === name && !rows.some((r) => r[0] !== "N" && /(^|[^+\w])N($|[^\w])/.test(r[0]) && r[1] === name), `d.m6 the shortcut list shows N once, with the tool's name (${lang}: ${withN.map((r) => r.join(" ")).join(" | ")})`);
}
setLanguage("en");

off();
check(!drawingTool(ID), "removed: the tool leaves the rail");
done("manual tool");
