// Module n, carving in the «Varietà» list (Signor Poletti, 05/12; contract «Carving nelle Varietà e
// carving da file», part A): Filum's five carvings are entries of the tatami's list, with pictures and
// the size in mm; carving and variety are one choice; Filum's «Carving» row is hidden for a tatami;
// files with `carve` open with that carving chosen.

import { check, done } from "../core/testkit";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { useStore } from "../../store";
import { runCommand } from "../core/commands";
import { setModeSource } from "../core/mode";
import { setLanguage, t } from "../core/i18n";
import { FILUM_SECTIONS, hiddenSectionsFor } from "../core/registry";
import { defaultStitch, rectPath } from "../../lib/geometry";
import type { DesignObject, FillParams, StitchDocument } from "../../types";
import { planOf } from "../worksheet/testkit";
import { readProject } from "../format/read";
import { nsdText } from "../format/serialize";
import { setSources, reloadVarieties } from "./load";
import { installVarieties } from "./install";
import { SET_COMMAND, VarietyFields, carvingEntries } from "./Panel";
import { CARVING_SECTION, hiddenFor } from "./hidden";
import { thumbnail } from "./thumbs";
import { CARVE_SIZE, CARVINGS, carveId, carvePatch, randomPatch, varietyById, varietyInUse, varietyPatch } from "./varieties";

const root = path.resolve(process.cwd(), "..");
const libDir = path.resolve(process.cwd(), "src/nova/varieties/library");
const shipped = Object.fromEntries(readdirSync(libDir).filter((f) => f.endsWith(".json")).map((f) => [f, readFileSync(path.join(libDir, f), "utf8")]));

(async () => {
  setLanguage("it");
  setSources(shipped, null);
  await reloadVarieties();
  const off = installVarieties();
  setModeSource(() => "studio");
  const st = () => useStore.getState();
  const obj = (id: string, stitch: DesignObject["stitch"]): DesignObject => ({ id, name: id, thread: "t1", visible: true, locked: false, trimAfter: false, stopAfter: false, paths: [rectPath(0, 0, 20, 20)], stitch });
  const tatami = (over: Partial<FillParams> = {}) => ({ ...defaultStitch("fill"), ...over }) as DesignObject["stitch"];
  const load = (objects: DesignObject[]) => st().setDoc({ ...st().doc, objects, nova: { schemaVersion: 1 } }, { history: false });
  const fill = (id: string) => st().doc.objects.find((o) => o.id === id)!.stitch as { type: "fill" } & FillParams;
  const get = (id: string) => st().doc.objects.find((o) => o.id === id)!;
  const lc = varietyById("lungo-corto-tatami")!;

  // ---- the same five carvings as Filum's core and panel
  const model = readFileSync(path.join(root, "crates/core/src/model.rs"), "utf8");
  const en = model.slice(model.indexOf("pub enum CarvePattern"));
  const variants = [...en.slice(0, en.indexOf("}")).matchAll(/^\s+([A-Z][a-z]+),/gm)].map((m) => m[1].toLowerCase()).filter((v) => v !== "none");
  check(JSON.stringify(variants) === JSON.stringify([...CARVINGS]), `i cinque carving sono quelli del motore (${variants.join(", ")})`);
  const dock = readFileSync(path.join(process.cwd(), "src/components/Dock.tsx"), "utf8");
  check(CARVINGS.every((c) => dock.includes(`["${c}", t("filum.pannelli.${c}")]`)), "e quelli del pannello di Filum");

  // ---- in the tatami's «Varietà» list, with pictures and the size in mm
  load([obj("t", tatami()), obj("s", { ...defaultStitch("satin"), width: 6 } as DesignObject["stitch"])]);
  const props = (id: string) => ({ o: get(id), targets: [id], up: () => {}, live: () => {}, begin: () => {} });
  let html = renderToStaticMarkup(createElement(VarietyFields, props("t")));
  check(CARVINGS.every((c) => html.includes(`>${t(`n.carve.${c}`)}<`)) && html.includes(t("n.carve")), "A i cinque carving sono nell'elenco Varietà del tatami");
  check(!renderToStaticMarkup(createElement(VarietyFields, props("s"))).includes(t("n.carve.waves")), "A non nel satin");
  check(!html.includes(t("n.carve.size")), "senza carving nessuna misura");
  const pics = new Set<string>([await thumbnail("normale", "tatami", varietyPatch("tatami", null), planOf)]);
  for (const e of carvingEntries()) pics.add(await thumbnail(e.id, "tatami", e.thumb ?? e.patch, planOf));
  check(pics.size === 6, `A anteprime dei carving fatte dal motore, tutte diverse e diverse da Normale (${pics.size})`);

  // ---- one choice: a carving takes the variety away, a variety takes the carving away
  runCommand(SET_COMMAND, { ids: ["t"], patch: varietyPatch("tatami", lc) });
  runCommand(SET_COMMAND, { ids: ["t"], patch: randomPatch("tatami", true) });
  const past = st().past.length;
  runCommand(SET_COMMAND, { ids: ["t"], patch: carvePatch("waves", get("t").stitch) });
  check(st().past.length === past + 1, "A scegliere un carving: un passo di Annulla");
  check(fill("t").carve === "waves" && fill("t").carveSize === CARVE_SIZE.default && !("lengthPattern" in fill("t")) && !("offsetPattern" in fill("t")) && !("lengthRange" in fill("t")), "A il carving toglie la varietà e il casuale (misura 6 mm se non c'era)");
  check(varietyInUse(get("t").stitch, "tatami") === carveId("waves") && (get("t").nova?.edited ?? []).includes("stitch.carve"), "A il carving è la voce in uso, in nova.edited");
  html = renderToStaticMarkup(createElement(VarietyFields, props("t")));
  check(html.includes(t("n.carve.size")) && !html.includes(t("n.random")), "A con un carving: la misura in mm, niente «Casuale» (non farebbe niente)");
  runCommand(SET_COMMAND, { ids: ["t"], patch: { carveSize: 9 } });
  runCommand(SET_COMMAND, { ids: ["t"], patch: carvePatch("bricks", get("t").stitch) });
  check(fill("t").carve === "bricks" && fill("t").carveSize === 9, "un altro carving tiene la misura scelta");
  runCommand(SET_COMMAND, { ids: ["t"], patch: varietyPatch("tatami", lc) });
  check(!("carve" in fill("t")) && JSON.stringify(fill("t").lengthPattern) === "[4,2]" && varietyInUse(get("t").stitch, "tatami") === lc.id, "A scegliere una varietà toglie il carving");
  runCommand(SET_COMMAND, { ids: ["t"], patch: carvePatch("circles", get("t").stitch) });
  runCommand(SET_COMMAND, { ids: ["t"], patch: varietyPatch("tatami", null) });
  check(!("carve" in fill("t")) && varietyInUse(get("t").stitch, "tatami") === "normale", "A «Normale» toglie il carving");
  st().undo();
  check(fill("t").carve === "circles", "un Annulla rimette il carving");

  // ---- files: a tatami with `carve` opens with that carving chosen, its values unchanged
  load([obj("f", tatami({ carve: "chevrons", carveSize: 12 } as Partial<FillParams>))]);
  const back = readProject("vecchio.nsd", new TextEncoder().encode(nsdText(st().doc))).doc as StitchDocument;
  const fs = back.objects[0].stitch as FillParams;
  check(fs.carve === "chevrons" && fs.carveSize === 12, "A il file si riapre uguale (carve, carveSize)");
  check(varietyInUse(back.objects[0].stitch, "tatami") === carveId("chevrons"), "A e nel pannello Varietà il suo carving è scelto");
  html = renderToStaticMarkup(createElement(VarietyFields, props("f")));
  const selected = html.split('aria-selected="true"').slice(1).map((x) => x.slice(0, x.indexOf("</button>")));
  check(selected.length === 1 && selected[0].includes(`>${t("n.carve.chevrons")}<`), "A la voce del carving è l'unica evidenziata");
  check(planOf(st().doc).coords.length === planOf(back).coords.length, "stessi punti dopo il salvataggio");

  // ---- Filum's «Carving» row hidden for a tatami (module 0's section name)
  check(JSON.stringify(hiddenFor(obj("x", tatami()))) === JSON.stringify([CARVING_SECTION]) && hiddenFor(obj("y", defaultStitch("satin"))).length === 0, "A la riga «Carving» di Filum va nascosta per il tatami (e solo lì)");
  if ((FILUM_SECTIONS as readonly string[]).includes(CARVING_SECTION)) check(hiddenSectionsFor([obj("x", tatami())]).has(CARVING_SECTION), "A il modulo 0 la nasconde");
  else console.log(`(il modulo 0 non ha ancora la sezione «${CARVING_SECTION}»: la riga di Filum resta finché non arriva)`);

  off();
  done("carving nelle Varietà");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
