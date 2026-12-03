// Corrections of build 0.3.0-2, points 3 and 5, and «Tasti rapidi degli strumenti dei moduli» (03/12):
// 5. a thread no object uses yet shows at once in the bottom bar, after the ones in sewing order;
// 3. a module's drawing tool may have a key (one letter): it picks the tool like Filum's letters, is in the
//    button's tooltip and in the single shortcut list (window and PDF); a key Filum or another tool uses is
//    an error when it registers; without keys everything is as today.

import { check, done } from "./testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { emptyDoc } from "../../store";
import type { DesignObject, StitchDocument } from "../../types";
import { FILUM_TOOL_KEYS, registerDrawingTool, toolForKey } from "./registry";
import { setFilumShortcuts, shortcutGroups } from "./shortcuts";
import { ToolRail } from "../../components/Bars";
import { setLanguage, addCatalog } from "./i18n";

const src = (...p: string[]) => readFileSync(path.join(process.cwd(), "src", ...p), "utf8");
setLanguage("en");

// --- 5. the bottom bar
const bar = src("components", "BottomBar.tsx");
check(/for \(const t of doc\.threads\) if \(!sewOrder\.some\(\(x\) => x\.t\.id === t\.id\)\) sewOrder\.push\(\{ t, n: 0 \}\);/.test(bar), "5. every thread of the design is in the bar, the unused ones too");
check(bar.indexOf("for (const b of seq)") < bar.indexOf("the threads no object uses yet"), "the ones in sewing order first, as today; the unused ones after");
// the list the bar draws, rebuilt as the bar does it (the bar itself loads the player: read, not drawn)
const obj = (id: string, thread: string): DesignObject => ({ id, name: id, thread, visible: true, locked: false, trimAfter: false, stopAfter: false, paths: [], stitch: { type: "running" } }) as unknown as DesignObject;
const doc: StitchDocument = { ...emptyDoc(), threads: ["A", "B", "N"].map((id) => ({ id, name: id, color: "#000000", brand: "", code: "" })), objects: [obj("o1", "B"), obj("o2", "A")] };
const order: string[] = ["B", "A"];
for (const t of doc.threads) if (!order.includes(t.id)) order.push(t.id);
check(order.join() === "B,A,N", "a thread just added (N), before drawing anything with it: at the end of the bar");

// --- 3. keys of the modules' tools
check(FILUM_TOOL_KEYS === Object.keys(Object.fromEntries([...src("App.tsx").matchAll(/^  ([a-z]): "\w+",$/gm)].map((m) => [m[1], 1]))).join(""), "Filum's tool letters are App.tsx's TOOL_KEYS");
for (const k of ["w", "k", "n"]) check(!FILUM_TOOL_KEYS.includes(k), `«${k.toUpperCase()}» is not one of Filum's tool letters`);
const Icon = () => null;
setFilumShortcuts(() => [
  { group: "Everywhere", rows: [["?", "Keyboard shortcuts"]] },
  { group: "Tools", rows: [["P / F / S", "Pen · running stitch · freehand · satin"]] },
]);
const before = JSON.stringify(shortcutGroups());
check(toolForKey("w") === undefined && !/\(W\)/.test(renderToStaticMarkup(createElement(ToolRail))), "no keys registered: nothing changes (list, rail)");
addCatalog({ "test.rails": "Satin a due binari" }, { "test.rails": "Two-rail satin" });
const off = registerDrawingTool({ id: "test.rails", module: "test", label: "test.rails", icon: Icon, key: "W", onPointer: () => {} });
check(toolForKey("w")?.id === "test.rails" && toolForKey("W")?.id === "test.rails", "the tool is found by its key (either case)");
check(/\} else if \(!e\.altKey && toolForKey\(k\)\) \{\s*\n\s*\/\/[^\n]*\n\s*s\.setTool\(toolForKey\(k\)!\.id as Tool\);/.test(src("App.tsx")), "App.tsx: the key picks the tool, like Filum's letters");
const rail = renderToStaticMarkup(createElement(ToolRail));
check(/data-nova="test"[^>]*title="Two-rail satin \(W\)"/.test(rail), "the button's tooltip shows the key: «Two-rail satin (W)»");
const groups = shortcutGroups();
check(JSON.stringify(groups[1].rows.at(-1)) === JSON.stringify(["W", "Two-rail satin", "test"]) && groups[0].rows.length === 1, "the shortcut list (window and PDF): «W  Two-rail satin» after Filum's tools, marked with its module");
let err = "";
try {
  registerDrawingTool({ id: "test.bad", module: "test", label: "x", icon: Icon, key: "p", onPointer: () => {} });
} catch (e) {
  err = (e as Error).message;
}
check(/«P» is Filum's/.test(err), `a key that covers one of Filum's is an error (${err})`);
err = "";
try {
  registerDrawingTool({ id: "test.twice", module: "other", label: "x", icon: Icon, key: "w", onPointer: () => {} });
} catch (e) {
  err = (e as Error).message;
}
check(/«W» is already "test\.rails"'s/.test(err), "a key another module's tool already has is an error");
err = "";
try {
  registerDrawingTool({ id: "test.long", module: "test", label: "x", icon: Icon, key: "ww", onPointer: () => {} });
} catch (e) {
  err = (e as Error).message;
}
check(/one letter/.test(err), "a key is one letter");
off();
check(JSON.stringify(shortcutGroups()) === before && toolForKey("w") === undefined, "tool removed: list and keys as before");
check(/key: "[a-z]"|key\?: string/.test(src("nova", "core", "registry.ts")), "DrawingToolEntry has the key field");
setLanguage("it");
done("tasti degli strumenti e fili nuovi nella barra");
