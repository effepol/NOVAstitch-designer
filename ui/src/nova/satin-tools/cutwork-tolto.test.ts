// Cutwork tolto (rev 2329/2332, punto 5; come la #467 di 0): the Path menu's «Cutwork segmentation», the Cutwork
// section of a running line's panel, their code, texts and tests are gone. The data field (stitch.cutworkNeedle) and
// the engine stay: a design saved with cutwork pieces opens and saves again the same.
//   ct.1 the code is gone (CutworkPanel.tsx, lib/cutwork.ts) and nothing imports it;
//   ct.2 no menu item and no panel section;
//   ct.3 its texts are gone from the catalogues and listed as removed (eccezioni-i3.json, rev 2332);
//   ct.4 a saved design with cutwork pieces (cutworkNeedle 1..4) opens and saves again the same.

import { check, done } from "../core/testkit";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { readProject } from "../format/read";
import { nsdText } from "../format/serialize";
import type { DesignObject } from "../../types";

const ui = process.cwd();
const src = (...p: string[]) => path.join(ui, "src", ...p);
const files = (dir: string): string[] => readdirSync(dir).flatMap((f) => (statSync(path.join(dir, f)).isDirectory() ? files(path.join(dir, f)) : [path.join(dir, f)]));

// ct.1
check(!existsSync(src("components", "CutworkPanel.tsx")) && !existsSync(src("lib", "cutwork.ts")) && !existsSync(src("lib", "cutwork.test.ts")), "ct.1 CutworkPanel.tsx, lib/cutwork.ts and its test are gone");
const code = files(src()).filter((f) => /\.tsx?$/.test(f) && !f.includes(`${path.sep}wasm${path.sep}`) && !f.endsWith("cutwork-tolto.test.ts"));
const importers = code.filter((f) => /from "[^"]*(CutworkPanel|lib\/cutwork|\.\/cutwork)"/.test(readFileSync(f, "utf8")));
check(importers.length === 0, `ct.1 nothing imports them (${importers.map((f) => path.relative(ui, f)).join(", ") || "—"})`);

// ct.2
const menu = readFileSync(src("components", "menuModel.ts"), "utf8");
const dock = readFileSync(src("components", "Dock.tsx"), "utf8");
check(!/cutwork_segmentation|runCutwork/.test(menu), "ct.2 no «Cutwork segmentation» in the Path menu");
check(!/CutworkSection/.test(dock), "ct.2 no Cutwork section in a running line's panel");

// ct.3
const KEYS = [
  "filum.menu.cutwork_segmentation", "filum.messaggi.cutwork_needle_n", "filum.pannelli.angles_this_knife_cuts_0", "filum.pannelli.by_needle",
  "filum.pannelli.cut_by_needle_needle", "filum.pannelli.cutwork", "filum.pannelli.cutwork_n_pieces.one", "filum.pannelli.cutwork_n_pieces.other",
  "filum.pannelli.keep_original", "filum.pannelli.keep_the_line_hidden_to", "filum.pannelli.needle_v1", "filum.pannelli.sew_all_pieces_of_one",
  "filum.pannelli.split_for_cutwork_needles", "filum.pannelli.split_this_line_by_direction",
];
const cat = (f: string) => JSON.parse(readFileSync(src("nova", "i18n", "filum", f), "utf8")) as Record<string, string>;
const [it, en] = [cat("it.json"), cat("en.json")];
const tolte = (JSON.parse(readFileSync(src("nova", "i18n", "filum", "eccezioni-i3.json"), "utf8")).tolte as { chiave?: string; contratto?: string }[]);
check(KEYS.every((k) => !(k in it) && !(k in en)), "ct.3 the Cutwork texts are gone from it.json and en.json");
check(KEYS.every((k) => tolte.some((x) => x.chiave === k && x.contratto === "rev 2332")), "ct.3 each listed as removed (rev 2332)");
const core = (f: string) => JSON.parse(readFileSync(src("nova", "core", f), "utf8")) as Record<string, string>;
check(!("core.cutwork.needle" in core("it.json")) && !("core.cutwork.needle" in core("en.json")), "ct.3 module 0's «{name} · needle {n}» is gone too");

// ct.4
const base = JSON.parse(readFileSync(path.join(ui, "..", "schema", "examples", "Stemma.nsd"), "utf8"));
const running = (base.objects as DesignObject[]).find((o) => o.stitch.type === "running")!;
const pieces = [1, 2, 3, 4].map((n) => ({ ...running, id: `cw${n}`, name: `${running.name} · ago ${n}`, stitch: { ...running.stitch, cutworkNeedle: n } }) as DesignObject);
const doc = { ...base, objects: [...base.objects, ...pieces] };
const read = readProject("cutwork.nsd", new TextEncoder().encode(JSON.stringify(doc))).doc;
const byId = new Map(read.objects.map((o) => [o.id, o]));
check(read.objects.length === doc.objects.length && pieces.every((p) => JSON.stringify(byId.get(p.id)?.stitch) === JSON.stringify(p.stitch)), "ct.4 a design with cutwork pieces opens with each piece and its needle");
const again = readProject("cutwork.nsd", new TextEncoder().encode(nsdText(read))).doc;
check(JSON.stringify(again.objects) === JSON.stringify(read.objects), "ct.4 saved and opened again: the same objects");

done("Cutwork tolto (rev 2332)");
