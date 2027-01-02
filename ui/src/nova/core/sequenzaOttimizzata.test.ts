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
// q.7 b.reorder keeps Ottimizza's order (16/12): on a design with nova.optimizations a reorder that moves a piece of
//     Ottimizza, or puts an object between two, is refused, with the notice «Disegno ottimizzato: per cambiare l'ordine,
//     De-ottimizza prima» and «De-ottimizza»: from the panel (a row with pieces dragged, another row left above or below
//     a joined row) and calling b.reorder directly (Assisted, bridge): a CommandError «optimized», the design unchanged
// q.8 the same notice on the click on a locked row's connection icon (Studio's menu, Assisted's trim)

import { check, done } from "./testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import type { DesignObject, StitchDocument } from "../../types";
import { readProject } from "../format/read";
import { clickSelection, panelRows, rowOf, type PanelRow } from "../sequence/rows";
import { hasOptimizerPieces, joinOptimized, ownersOf, reorderRefused, type OptimizedRow } from "./optimizedRows";
import { setOrderLockedOpener } from "./orderLocked";
import { CommandError, runCommand } from "./commands";
import { registerSequenceCommands } from "../sequence/commands";
import { dropOnto } from "../sequence/rows";
import { useStore } from "../../store";
import { registerDeoptimize } from "./optimizeButton";
import { setLanguage, t } from "./i18n";
import it from "./it.json";

setLanguage("it");
const DIR = path.join(process.cwd(), "src", "nova", "core", "sequenza-pr4");
const objectRows = (rows: PanelRow[]) => rows.filter((r): r is Extract<PanelRow, { kind: "object" }> => r.kind === "object");
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const FILUM_LINK = (o: DesignObject) => o.stitch.type === "running" && /\blink \d+$/.test(o.name);
let deoptimized = 0;
type Case = { name: string; opt: StitchDocument; rows: { row: { ids: string[]; key: string } }[] };
const cases: Case[] = [];
/** The design with strada A's record (as Ottimizza leaves it). */
const optimizedDoc = (d: StitchDocument): StitchDocument => ({
  ...d,
  nova: { ...d.nova, optimizations: [{ id: "r-1", level: "design", objectIds: d.objects.map((o) => o.id), algorithm: "r/A", params: {}, status: "optimized" }] } as StitchDocument["nova"],
});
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
  // q.7 from the panel: every drop the panel can make (dropOnto), on the design with its record: every object is in
  //     objectIds (strada A's record), split or whole, so every drop is refused (rev 2231)
  const opt = optimizedDoc(after);
  let drops = 0;
  const allowed: string[] = [];
  for (const r of rows)
    for (const o of rows)
      for (const at of ["above", "below"] as const) {
        if (o === r) continue;
        const target = dropOnto(opt, r.row.ids, o.row.ids, at);
        if (!target) continue;
        drops++;
        if (!reorderRefused(opt, target.ids, target.toIndex)) allowed.push(`${r.row.key}→${at} ${o.row.key}`);
      }
  check(drops > 0 && allowed.length === 0, `q.7 ${name}: no row of the optimized design is reordered, split or whole, nor left beside a joined row (${drops} drops)${allowed.length ? `; allowed: ${allowed.join(", ")}` : ""}`);
  // an object added after the optimization (not in objectIds): moved before or after Ottimizza's objects, not between
  const last = opt.objects[opt.objects.length - 1];
  const added: StitchDocument = { ...opt, objects: [...opt.objects, { ...last, id: "added-1", name: "aggiunto", visitOf: undefined, span: undefined } as DesignObject] };
  const n = added.objects.length;
  check(!reorderRefused(added, ["added-1"], 0), `q.7 ${name}: an object added after is moved before Ottimizza's objects`);
  check(reorderRefused(added, ["added-1"], Math.floor(n / 2)), `q.7 ${name}: an object added after is not put between Ottimizza's objects`);
  check(reorderRefused(added, [opt.objects[0].id], n), `q.7 ${name}: an object of Ottimizza is not moved after an object added after`);
  check(!reorderRefused(after, rows[0].row.ids, opt.objects.length), `q.7 ${name}: without nova.optimizations, b.reorder as before`);
  cases.push({ name, opt, rows });
  // q.4
  check(JSON.stringify(after) === kept, `q.4 ${name}: the document is not changed`);
  const plain = panelRows(before);
  check(same(joinOptimized(before, plain, rowOf).map((r) => r.key), plain.map((r) => r.key)), `q.4 ${name}: before Ottimizza the rows as they are`);
}
check((it as Record<string, string>)["core.sequence.optimized"] === "Diviso da Ottimizza in {n} tratti" && t("core.sequence.optimized", { n: 3 }) === "Diviso da Ottimizza in 3 tratti", "q.3 the mark's text");
// q.5, q.7, q.8: the panel
{
  const src = readFileSync(path.join(process.cwd(), "src", "nova", "sequence", "SequencePanel.tsx"), "utf8");
  check(/joinOptimized\(doc, panelRows\(/.test(src) && src.includes("core.sequence.optimized") && src.includes('data-nova-anchor="b.optimized"'), "q.5 the Sequence panel joins Ottimizza's pieces and shows the mark (b.optimized)");
  check(/onDragStart=\{\(e\) => \{\s*(\/\/[^\n]*\n\s*)?if \((locked \|\| )?h\.locked\(r\)\) return void e\.preventDefault\(\);/.test(src), "q.7 the drag of a row with Ottimizza's pieces does not start (the notice)");
  check(/try \{\s*runCommand\("b\.reorder", target\);\s*\} catch \(err\) \{\s*if \(!\(err instanceof CommandError\)\) throw err;/.test(src), "q.7 a drop b.reorder refuses: the design as it is, the notice is b.reorder's");
  check(/locked: \(r: SequenceRow\) => \{[^}]*const kept = optimizedIds\(doc\);\s*if \(!r\.ids\.some\(\(id\) => kept\.has\(id\)\)\) return false;\s*void tellOrderLocked\(\);/.test(src), "q.7 the panel's notice, on every row whose order Ottimizza chose, is the same as b.reorder's");
  check(/if \(!handlers\.locked\(r\)\) setMenu\(\{ x, y, items: linkMenu\(/.test(src), "q.8 Studio: the connection's menu on a locked row is the notice");
  check(/h\.locked\(r\) \|\| run(Command|FromPanel)\("b\.setTrimAfter"/.test(src), "q.8 Assisted: the trim on a locked row is the notice");
  check(/tie\("end"\)/.test(src) && !/h\.locked\(r\) \|\| tie/.test(src), "q.8 the end tie and stop stay editable (on the last piece)");
}
{
  const c = cases.find((x) => x.name === "12-misto")!;
  const row = (id: string) => c.rows.find((r) => r.row.ids.includes(id))!;
  const pairs: [string, string, "above" | "below"][] = [["F1", "R1", "below"], ["R1", "F1", "above"], ["F1", "S1-v3", "above"], ["S1-v3", "R1", "below"], ["R1", "S1-v3", "above"]];
  const tried = pairs.map(([a, b, at]) => dropOnto(c.opt, row(a).row.ids, row(b).row.ids, at)).filter((x): x is NonNullable<typeof x> => !!x);
  check(tried.length >= 3 && tried.every((x) => reorderRefused(c.opt, x.ids, x.toIndex)), `q.7 12-misto: the drops among F1, R1, S1 are refused (${tried.length})`);
}
check((it as Record<string, string>)["core.sequence.locked"] .startsWith("È bloccato.") && (it as Record<string, string>)["core.sequence.locked.title"] === "Disegno ottimizzato", "q.7 the notice's text");

// q.7 calling b.reorder directly (Assisted, bridge)
async function direct(): Promise<void> {
  const off = registerSequenceCommands();
  let told = 0;
  let answer = true;
  setOrderLockedOpener(async (can) => (told++, can && answer));
  for (const { name, opt, rows } of cases) {
    const locked = rows.find((r) => hasOptimizerPieces(opt, r.row.ids))!;
    const other = rows.find((r) => r !== locked)!;
    const target = dropOnto(opt, locked.row.ids, other.row.ids, "above") ?? dropOnto(opt, locked.row.ids, other.row.ids, "below")!;
    useStore.getState().setDoc(opt, { history: false });
    const was = deoptimized;
    let err: unknown = null;
    try {
      runCommand("b.reorder", target);
    } catch (e) {
      err = e;
    }
    await Promise.resolve();
    await Promise.resolve();
    check(err instanceof CommandError && err.code === "optimized" && err.message === t("core.sequence.locked"), `q.7 ${name}: b.reorder refuses (CommandError «optimized»)`);
    check(useStore.getState().doc === opt && useStore.getState().past.length === 0, `q.7 ${name}: the design unchanged, no Undo step`);
    check(deoptimized === was + 1, `q.7 ${name}: the notice, and its «De-ottimizza» runs r's De-optimise`);
  }
  check(told === cases.length, `q.7 one notice for each refusal (${told})`);
  // the same without a record: reordered as before
  const plain = cases[0].opt;
  const bare: StitchDocument = { ...plain, nova: { ...plain.nova, optimizations: [] } as StitchDocument["nova"] };
  useStore.getState().setDoc(bare, { history: false });
  const t0 = dropOnto(bare, cases[0].rows[0].row.ids, cases[0].rows[1].row.ids, "below");
  if (t0) runCommand("b.reorder", t0);
  check(!t0 || useStore.getState().doc !== bare, "q.7 without nova.optimizations: b.reorder as before");
  answer = false;
  setOrderLockedOpener(null);
  off();
  unregister();
}
void direct().then(() => done("Sequence after Ottimizza: q"));
