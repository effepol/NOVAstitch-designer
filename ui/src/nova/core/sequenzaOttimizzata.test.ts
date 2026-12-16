// The Sequence after «Ottimizza disegno» (module 0, rev 2208 g / rev 2160, proposal approved 16/12), on module b's four
// small bench designs (contenuti claude/banco-percorsi 8bd283e, passi/per-0-sequenza-pr4: the file before and the objects
// Ottimizza made, round d22f232):
// q.1 one row for every original object still sewn: as many rows as the originals the pieces belong to (Ottimizza
//     takes away Filum's old «link» runnings between columns, its passages do their work)
// q.2 a click on the row selects all its pieces: its visits (-vN), passages (-rpN) and sparse satins (-rzN)
// q.3 the row is in the place of its first visit, with its name, and the mark «Diviso da Ottimizza in N tratti»
// q.4 the document is not changed; a design Ottimizza did not touch keeps its rows as they are
// q.5 the Sequence panel uses it (SequencePanel.tsx, module b's, minimal change)
// q.6 only Filum's «link» runnings may go away with Ottimizza (a running named «… link N»), never an object that sews the design
// q.7 a row with Ottimizza's pieces is not dragged: the notice «Disegno ottimizzato: per cambiare l'ordine, De-ottimizza prima»
//     with «De-ottimizza»; other rows are dragged as before
// q.8 the same on the click on the row's connection icon (Studio's menu, Assisted's trim)

import { check, done } from "./testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import type { DesignObject, StitchDocument } from "../../types";
import { readProject } from "../format/read";
import { clickSelection, panelRows, rowOf, type PanelRow } from "../sequence/rows";
import { hasOptimizerPieces, joinOptimized, orderLockedNotice, ownersOf, type OptimizedRow } from "./optimizedRows";
import { registerDeoptimize } from "./optimizeButton";
import { setLanguage, t } from "./i18n";
import it from "./it.json";

setLanguage("it");
const DIR = path.join(process.cwd(), "src", "nova", "core", "sequenza-pr4");
const objectRows = (rows: PanelRow[]) => rows.filter((r): r is Extract<PanelRow, { kind: "object" }> => r.kind === "object");
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const FILUM_LINK = (o: DesignObject) => o.stitch.type === "running" && /\blink \d+$/.test(o.name);
let deoptimized = 0;
const unregister = registerDeoptimize({ isOptimized: (d) => d.objects.some((o) => (o as { visitOf?: string }).visitOf), run: async () => void deoptimized++ });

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
  // q.6
  const gone = before.objects.filter((o) => !originals.includes(o.id));
  check(gone.every(FILUM_LINK), `q.6 ${name}: what goes away is only Filum's links (${gone.map((o) => o.name).join(", ") || "nothing"})`);
  // q.7, q.8: the rows with Ottimizza's pieces are locked, with the notice and «De-ottimizza»; the others not
  for (const r of rows) {
    const pieces = hasOptimizerPieces(after, r.row.ids);
    const notice = orderLockedNotice(after, r.row.ids);
    if (!pieces) {
      check(notice === null, `q.7 ${name} ${r.row.key}: no piece of Ottimizza, dragged and linked as before`);
      continue;
    }
    const [line, button] = notice ?? [];
    const ok = notice?.length === 2 && typeof line === "object" && line.disabled === true && line.label === "Disegno ottimizzato: per cambiare l'ordine, De-ottimizza prima" && typeof button === "object" && button.label === "De-ottimizza";
    check(ok, `q.7 ${name} ${r.row.key}: not dragged, the notice with «De-ottimizza»`);
    const was = deoptimized;
    if (typeof button === "object") button.run?.();
    check(deoptimized === was + 1, `q.7 ${name} ${r.row.key}: «De-ottimizza» runs r's De-optimise`);
  }
  check(rows.some((r) => hasOptimizerPieces(after, r.row.ids)), `q.7 ${name}: some rows are locked`);
  // q.4
  check(JSON.stringify(after) === kept, `q.4 ${name}: the document is not changed`);
  const plain = panelRows(before);
  check(same(joinOptimized(before, plain, rowOf).map((r) => r.key), plain.map((r) => r.key)), `q.4 ${name}: before Ottimizza the rows as they are`);
}
check((it as Record<string, string>)["core.sequence.optimized"] === "Diviso da Ottimizza in {n} tratti" && t("core.sequence.optimized", { n: 3 }) === "Diviso da Ottimizza in 3 tratti", "q.3 the mark's text");
// q.5
{
  const src = readFileSync(path.join(process.cwd(), "src", "nova", "sequence", "SequencePanel.tsx"), "utf8");
  check(/joinOptimized\(doc, panelRows\(/.test(src) && src.includes("core.sequence.optimized") && src.includes('data-nova-anchor="b.optimized"'), "q.5 the Sequence panel joins Ottimizza's pieces and shows the mark (b.optimized)");
  check(/onDragStart=\{\(e\) => \{\s*if \(h\.locked\(r, e\.clientX, e\.clientY\)\) return void e\.preventDefault\(\);/.test(src), "q.7 the drag of a row starts only when it is not locked");
  check(/linkMenu: \(r: SequenceRow, x: number, y: number\) => setMenu\(\{ x, y, items: orderLockedNotice\(doc, r\.ids\) \?\?/.test(src), "q.8 Studio: the connection's menu on a locked row is the notice");
  check(/h\.locked\(r, e\.clientX, e\.clientY\) \|\| runCommand\("b\.setTrimAfter"/.test(src), "q.8 Assisted: the trim on a locked row is the notice");
  check(/runCommand\("b\.setTie|tie\("end"\)/.test(src) && !/h\.locked\(r[^)]*\) \|\| tie/.test(src), "q.8 the end tie and stop stay editable (on the last piece)");
}
unregister();
check(orderLockedNotice({ objects: [{ id: "A-v1", visitOf: "A" }] } as unknown as StitchDocument, ["A-v1"])?.length === 1, "q.7 De-optimise not registered: the notice alone");
done("Sequence after Ottimizza: q");
