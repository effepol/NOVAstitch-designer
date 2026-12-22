// Segnalazioni di w (rev 2351), for #490:
//   sw.1 hidden guides (View ▸ «Mostra guide» off) do not snap: snapNow() gives guides off while they are hidden;
//   sw.3 a closed shape with 2 nodes and curved sides (a lens leaf, common in SVGs) is a closed area: the fills are
//        offered (components/StitchPanel.tsx hasClosed) and the engine stitches it; 2 nodes with straight sides are not; 3 nodes are;
//   sw.4 several objects selected: the stitch type in the panel's section title goes through the translations
//        (components/Dock.tsx), Italian in Italian: no type name written in the code.

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { initSync, StitchEngine } from "../../wasm/pkg/filum_wasm";
import { emptyDoc } from "../../store";
import type { DesignObject } from "../../types";
import { setSnapOn } from "./guide";
import { snapNow } from "./guideUi";
import { hasClosed } from "../../components/StitchPanel";
import { setLanguage, t } from "../core/i18n";
import "./texts";

// sw.1
setSnapOn({ guides: true, show: true });
check(snapNow().guides, "sw.1 guides shown and on: they snap");
setSnapOn({ guides: true, show: false });
check(!snapNow().guides, "sw.1 guides hidden: they do not snap");
setSnapOn({ guides: false, show: true });
check(!snapNow().guides, "sw.1 guides off: they do not snap");
setSnapOn({ guides: true, show: true });

// sw.3
const obj = (paths: DesignObject["paths"]) => ({ id: "a", name: "a", thread: "t1", paths, stitch: { type: "none" } }) as unknown as DesignObject;
const lens = obj([{ closed: true, nodes: [{ p: [0, 0], o: [5, -6], i: [5, 6] }, { p: [10, 0], o: [5, 6], i: [5, -6] }] }]);
const flat = obj([{ closed: true, nodes: [{ p: [0, 0] }, { p: [10, 0] }] }]);
const tri = obj([{ closed: true, nodes: [{ p: [0, 0] }, { p: [10, 0] }, { p: [5, 8] }] }]);
const open = obj([{ closed: false, nodes: [{ p: [0, 0], o: [5, -6] }, { p: [10, 0], i: [5, -6] }] }]);
check(hasClosed(lens), "sw.3 a lens leaf, 2 nodes with curved sides: a closed area, fills offered");
check(!hasClosed(flat), "sw.3 2 nodes, straight sides: no area");
check(hasClosed(tri), "sw.3 3 nodes: a closed area, as before");
check(!hasClosed(open), "sw.3 an open curve: no area");
initSync({ module: readFileSync(path.join(process.cwd(), "src", "wasm", "pkg", "filum_wasm_bg.wasm")) });
const base = emptyDoc();
const leaf = { ...lens, thread: base.threads[0]?.id ?? "t1", paths: [{ closed: true, nodes: [{ p: [20, 30], o: [30, 15], i: [30, 45] }, { p: [40, 30], o: [30, 45], i: [30, 15] }] }], stitch: { type: "fill", angle: 0, spacing: 0.4, length: 3 } } as unknown as DesignObject;
const planned = new StitchEngine().plan(JSON.stringify({ ...base, threads: base.threads.length ? base.threads : [{ id: "t1", name: "a", color: "#000000" }], objects: [leaf] })) as { flags: Uint8Array };
check(planned.flags.length > 50, `sw.3 the engine fills the lens leaf (${planned.flags.length} stitches)`);

// sw.4
const dock = readFileSync("src/components/Dock.tsx", "utf8");
check(!/"No stitches"|"Manual stitch"|"Appliqué"/.test(dock), "sw.4 no type name written in Dock.tsx");
check(!/\{types\.join\(" · "\)\}/.test(dock), "sw.4 the panel's head (2 objects · type) translated too, not the raw type");
check(/NOVAstitch \(module m, rev 2351\)/.test(dock) && /filum\.pannelli\.tipo\./.test(dock), "sw.4 the section title through the translations (marked)");
setLanguage("it");
check(t("filum.pannelli.tipo.none") === "Non cucito" && t("filum.pannelli.tipo.fill") === "Riempimento", "sw.4 Italian: «Non cucito», «Riempimento»");

done("segnalazioni di w");
