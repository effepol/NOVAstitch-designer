// NOVAstitch (module 0, contract rev 2303): the four routing tools taken from Ink/Stitch (auto-route of
// running stitch, redwork, auto-route of satin columns, jumps to running stitch) are gone from the bar, the
// menu and the Route window, because they interfere with Ottimizza. A design saved with their results opens
// as it was: the routed lines, the redwork, the routed satins, the connectors and the originals kept hidden
// are ordinary objects, and none is lost or changed (the engine skips the hidden ones, as before).

import { check, done } from "./testkit";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { readProject } from "../format/read";
import { nsdText } from "../format/serialize";
import type { DesignObject } from "../../types";
import { withoutRemoved, type Tolta } from "../i18n/filum/tolte.mjs";

const ui = process.cwd();
const root = path.resolve(ui, "..");
const src = (...p: string[]) => path.join(ui, "src", ...p);

// --- the tools are gone, with their window
check(["lib/autoRoute.ts", "lib/route.ts", "components/RouteDialog.tsx"].every((f) => !existsSync(src(...f.split("/")))), "the routing tools' code is gone");
const bars = readFileSync(src("components", "Bars.tsx"), "utf8");
const menu = readFileSync(src("components", "menuModel.ts"), "utf8");
check(!/autoRoute|AutoSatinBar|openRoute|filum\.barre\.(auto_route|redwork)/.test(bars), "the bar has no auto-route, redwork or satin auto-route button");
check(!/openRoute|filum\.menu\.(route|auto_route_running_stitch|auto_route_satin_columns|jumps_to_running_stitch)\b/.test(menu), "the menu has no Route submenu");
check(!/"route"/.test(readFileSync(src("store.ts"), "utf8").split("export type DialogName")[1].split(";")[0]), "no Route window");

// --- a design saved with their results
const base = JSON.parse(readFileSync(path.join(root, "schema", "examples", "Stemma.nsd"), "utf8"));
const objs = base.objects as DesignObject[];
const running = objs.find((o) => o.stitch.type === "running")!;
const satin = objs.find((o) => o.stitch.type === "satin")!;
const saved = [
  { ...running, id: "routed", name: "Birds (percorso automatico)", routed: true },
  { ...running, id: "redwork", name: "Birds (redwork)", routed: true },
  { ...running, id: "connector", name: "Collegamento" },
  { ...satin, id: "satins", name: "Badge ring (percorso automatico)" },
  { ...satin, id: "original", name: "Badge ring (originale)", visible: false },
];
const doc = { ...base, objects: [...objs, ...saved] };
const read = readProject("salvato.nsd", new TextEncoder().encode(JSON.stringify(doc))).doc;
const byId = new Map(read.objects.map((o) => [o.id, o]));
check(read.objects.length === doc.objects.length, `no object lost: ${read.objects.length} of ${doc.objects.length}`);
check(saved.every((o) => byId.get(o.id)?.name === o.name && JSON.stringify(byId.get(o.id)?.stitch) === JSON.stringify(o.stitch)), "each keeps its name and stitch");
check(byId.get("routed")?.routed === true && byId.get("redwork")?.routed === true, "the routed lines keep their mark (the overlap check leaves them alone)");
check(byId.get("original")?.visible === false, "the original stays hidden (not sewn twice)");
// saved again: the same objects
const again = readProject("salvato.nsd", new TextEncoder().encode(nsdText(read))).doc;
check(JSON.stringify(again.objects) === JSON.stringify(read.objects), "saved and opened again: the same objects");

// --- their generic counts («{n} lines») count only on the screens listed: their model would hide other texts
const tolte = JSON.parse(readFileSync(src("nova", "i18n", "filum", "eccezioni-i3.json"), "utf8")).tolte as Tolta[];
const origine = JSON.parse(readFileSync(src("nova", "i18n", "filum", "origine-0.2.1.json"), "utf8"));
const counts = tolte.filter((t) => /^filum\.messaggi\.n_(lines|paths|satins)\./.test(t.chiave ?? ""));
check(counts.length === 6 && counts.every((t) => t.solo_schermate), "the 6 generic counts are marked solo_schermate");
const screen = { "menu/0": ["Turn a picture into fills, satins and lines", "# lines"] };
check(withoutRemoved(screen, counts, origine)["menu/0"].length === 2, "a text ending in «lines» stays checked");
check(withoutRemoved(screen, counts.map((t) => ({ ...t, solo_schermate: false })), origine)["menu/0"].length === 0, "without the mark it would not");

done("strumenti di percorso presi da Ink/Stitch tolti (rev 2303)");
