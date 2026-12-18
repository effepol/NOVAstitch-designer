// Module m in the app: the commands are registered and removed, every text has
// both languages, nothing of Filum is touched (the tools come with the registry).

import { check, done } from "../core/testkit";
import { getCommand } from "../core/commands";
import { objectDoubleClick, panels, runEditPasses, runImportSteps, toolForKey } from "../core/registry";
import { useStore, emptyDoc } from "../../store";
import { runCommand } from "../core/commands";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { arc, shape } from "./fixtures";
import { setFilumShortcuts, shortcutGroups } from "../core/shortcuts";
import { installShortcutSource } from "../worksheet/shortcuts";
import { readFileSync } from "node:fs";
import path from "node:path";
import { setLanguage, t } from "../core/i18n";
import { installSatinTools } from "./install";
import { SATIN_TOOL_COMMANDS } from "./commands";
import it from "./it.json";
import en from "./en.json";

const off = installSatinTools();
for (const c of SATIN_TOOL_COMMANDS) check(!!getCommand(c.id) && c.id.startsWith("m."), `${c.id} is registered`);
const keys = (o: Record<string, string>) => Object.keys(o).sort().join();
check(keys(it) === keys(en) && Object.keys(it).every((k) => k.startsWith("m.")), "it.json and en.json have the same m.* keys");
setLanguage("it");
check(t("m.twoRails.oddDropped").startsWith("Numero di click dispari"), "Italian text from the catalog");
setLanguage("en");
check(panels().some((p) => p.module === "m" && p.id === "m.split"), "the «Dividi e dirigi» panel comes from the registry");
const anchors = JSON.parse(readFileSync(path.resolve(process.cwd(), "src", "nova", "satin-tools", "anchors.json"), "utf8"));
const src = ["SplitPanel.tsx", "CornerButtons.tsx"].map((f) => readFileSync(path.resolve(process.cwd(), "src", "nova", "satin-tools", f), "utf8")).join("\n");
// the corner buttons name their anchor from the style: m.corners.${style}
const used = [...new Set([...[...src.matchAll(/data-nova-anchor="([^"]+)"/g)].map((m) => m[1]), ...(/data-nova-anchor=\{`m\.corners\.\$\{style\}`\}/.test(src) ? ["normal", "mitred", "capped", "overlap"].map((s) => `m.corners.${s}`) : [])])];
check(used.length > 0 && used.every((a) => a in anchors) && Object.keys(anchors).every((a) => used.includes(a) && a.startsWith("m.")), `every lesson anchor of the panel and of the corner buttons is in anchors.json (${used.join(", ")})`);

// module 0's keys and hooks (m parte 3, 02/12; keys: contract «Tasti rapidi degli strumenti dei moduli», 03/12)
check(toolForKey("w")?.id === "m.twoRails" && toolForKey("K")?.id === "m.split" && toolForKey("d")?.id === "m.directions", "W picks «Satin a due binari», K «Dividi e dirigi», D «Direzioni» (in the place of Filum's «Stitch direction»)");
setFilumShortcuts(() => [
  { group: "Everywhere", rows: [["Ctrl+Z", "Undo"]] },
  { group: "Tools", rows: [["V", "Select"]] },
]);
const offSource = installShortcutSource();
const keyRows = shortcutGroups().flatMap((g) => g.rows.filter((r) => r[2] === "m").map((r) => [g.group, ...r].join("|")));
check(keyRows.length === 4 && keyRows.includes(`Tools|W|${t("m.tool.twoRails")}|m`) && keyRows.includes(`Tools|K|${t("m.tool.split")}|m`) && keyRows.includes(`Tools|D|${t("m.tool.directions")}|m`) && keyRows.includes(`Tools|L|${t("m.tool.corners")}|m`), `W, K, D and L («Angoli», rev 2267) are in the shortcut list once each, with Filum's tools (${keyRows.join("; ")})`);
offSource();
const st = () => useStore.getState();
const bar = shape("bar", [
  [
    [0, 0],
    [10, 0],
    [10, 2],
    [0, 2],
  ],
]);
const dot = (id: string, x: number): DesignObject => shape(id, [
  [
    [x, 0.8],
    [x + 0.4, 0.8],
    [x + 0.4, 1.2],
    [x, 1.2],
  ],
]);
const docOf = (objects: DesignObject[]): StitchDocument => ({ ...emptyDoc(), threads: [{ id: "T1", name: "Rosso", color: "#cc0000", brand: "", code: "" }], objects });
st().setDoc(docOf([dot("L", -6), bar, dot("R", 16)]));
runCommand("m.split.apply", { id: "bar", cuts: [[[5, 0], [5, 2]]], directions: [] });
const piece = st().doc.objects.find((o) => o.stitch.type === "satin")!;
st().setTool("select" as never);
check(objectDoubleClick(piece, [1, 1]) && st().tool === ("m.split" as never) && st().selection.includes(piece.id), "a double click on a group's piece reopens its lines («Dividi e dirigi»)");
st().setTool("select" as never);
check(!objectDoubleClick(st().doc.objects.find((o) => o.id === "L")!, [-5.8, 1]) && st().tool === ("select" as never), "…on any other object it is Filum's");
// after an edit: the program's start and end follow the neighbours
const before = st().doc;
const firstX = (d: StitchDocument) => Math.min(...d.objects.filter((o) => o.stitch.type === "satin")[0].paths.flatMap((sp) => sp.nodes.map((n) => n.p[0])));
const swapped: StitchDocument = { ...before, objects: before.objects.map((o) => (o.id === "L" ? dot("L", 16) : o.id === "R" ? dot("R", -6) : o)) };
const passed = runEditPasses(before, swapped);
check(firstX(before) < 1 && firstX(passed) > 4, "after an edit the group's automatic start and end follow its neighbours");
// after an SVG import: «ciao» parted
const circle = (c: Vec2, r: number) => arc(c, r, 0, 360, 32).slice(0, -1);
const ciao = shape("ciao", [[...arc([2, 2], 2, 40, 320, 24), ...arc([2, 2], 1.2, 320, 40, 24)], [[5, 0], [5.8, 0], [5.8, 3.5], [5, 3.5]], circle([5.4, 4.6], 0.45), circle([8.5, 2], 2), circle([8.5, 2], 1.1), circle([13.5, 2], 2), circle([13.5, 2], 1.1)]);
check(runImportSteps([ciao], { format: "svg", doc: docOf([ciao]) }).length === 5, "after an SVG import «ciao» is five objects (c, i, the dot, a, o)");

off();
check(!toolForKey("k") && !runImportSteps([ciao], { format: "svg", doc: docOf([ciao]) }).some((o) => o.id !== "ciao"), "uninstalling removes the keys and the hooks");
check(SATIN_TOOL_COMMANDS.every((c) => !getCommand(c.id)) && !panels().some((p) => p.id === "m.split"), "uninstalling removes the commands and the panel");
done("module m in the app");
