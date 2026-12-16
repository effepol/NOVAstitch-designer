// The Sequence after «Ottimizza disegno» (module 0, rev 2208 g / rev 2160, proposal approved 16/12), on module b's four
// small bench designs (contenuti claude/banco-percorsi 8bd283e, passi/per-0-sequenza-pr4: the file before and the objects
// Ottimizza made, round d22f232):
// q.1 one row for every original object still sewn: as many rows as the originals the pieces belong to (Ottimizza
//     takes away Filum's old «link» runnings between columns, its passages do their work)
// q.2 a click on the row selects all its pieces: its visits (-vN), passages (-rpN) and sparse satins (-rzN)
// q.3 the row is in the place of its first visit, with its name, and the mark «Diviso da Ottimizza in N tratti»
// q.4 the document is not changed; a design Ottimizza did not touch keeps its rows as they are
// q.5 the Sequence panel uses it (SequencePanel.tsx, module b's, minimal change)

import { check, done } from "./testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import type { DesignObject, StitchDocument } from "../../types";
import { readProject } from "../format/read";
import { clickSelection, panelRows, rowOf, type PanelRow } from "../sequence/rows";
import { joinOptimized, ownersOf, type OptimizedRow } from "./optimizedRows";
import { setLanguage, t } from "./i18n";
import it from "./it.json";

setLanguage("it");
const DIR = path.join(process.cwd(), "src", "nova", "core", "sequenza-pr4");
const objectRows = (rows: PanelRow[]) => rows.filter((r): r is Extract<PanelRow, { kind: "object" }> => r.kind === "object");
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

for (const name of ["12-misto", "t01-satin-linea-singola", "06-lettera-a", "19-fill-e-satin-sopra"]) {
  const before = readProject(`${name}.nsd`, readFileSync(path.join(DIR, `${name}.nsd`))).doc;
  const made = JSON.parse(readFileSync(path.join(DIR, `${name}-tratti.json`), "utf8")) as { objects: DesignObject[] };
  const after: StitchDocument = { ...before, objects: made.objects };
  const kept = JSON.stringify(after);
  const rows = objectRows(joinOptimized(after, panelRows(after), rowOf));
  const owners = ownersOf(after);
  const originals = [...new Set(after.objects.map((o) => owners.get(o.id)!))];
  // q.1
  const ids = new Set(before.objects.map((o) => o.id));
  check(originals.every((id) => ids.has(id)), `q.1 ${name}: every piece belongs to an object of the design before`);
  check(rows.length === originals.length, `q.1 ${name}: one row per original (${rows.length} rows, ${originals.length} originals of ${before.objects.length} objects before, ${after.objects.length} after)`);
  // q.2
  const all = rows.flatMap((r) => r.row.ids);
  check(all.length === after.objects.length && new Set(all).size === all.length, `q.2 ${name}: every piece in exactly one row`);
  for (const id of originals) {
    const pieces = after.objects.filter((o) => owners.get(o.id) === id).map((o) => o.id);
    const row = rows.find((r) => r.row.ids.some((x) => owners.get(x) === id));
    check(!!row && same([...clickSelection([], row.row.ids, false)].sort(), [...pieces].sort()), `q.2 ${name} ${id}: the click selects its ${pieces.length} pieces`);
  }
  // q.3
  for (const r of rows) {
    const visits = after.objects.filter((o) => (o as { visitOf?: string }).visitOf === owners.get(r.row.ids[0])).length;
    const first = Math.min(...r.row.ids.map((id) => after.objects.findIndex((o) => o.id === id)));
    check(r.row.first.id === after.objects[first].id && (visits > 1 ? (r.row as OptimizedRow).optimized === visits : ((r.row as OptimizedRow).optimized ?? 0) <= 1), `q.3 ${name} ${r.row.key}: in the place of its first piece, ${visits > 1 ? `the mark with ${visits} stretches` : "no mark"}`);
  }
  // q.4
  check(JSON.stringify(after) === kept, `q.4 ${name}: the document is not changed`);
  const plain = panelRows(before);
  check(same(joinOptimized(before, plain, rowOf).map((r) => r.key), plain.map((r) => r.key)), `q.4 ${name}: before Ottimizza the rows as they are`);
}
check((it as Record<string, string>)["core.sequence.optimized"] === "Diviso da Ottimizza in {n} tratti" && t("core.sequence.optimized", { n: 3 }) === "Diviso da Ottimizza in 3 tratti", "q.3 the mark's text");
// q.5
{
  const src = readFileSync(path.join(process.cwd(), "src", "nova", "sequence", "SequencePanel.tsx"), "utf8");
  check(/joinOptimized\(doc, panelRows\(/.test(src) && src.includes("core.sequence.optimized"), "q.5 the Sequence panel joins Ottimizza's pieces and shows the mark");
}
done("Sequence after Ottimizza: q");
