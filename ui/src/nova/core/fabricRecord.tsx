// The fabric an optimization was made for (module 0, contract rev 2222, 2225; PR 4 h). Standard effepol/nsd-format
// 2e46e99 (twin) / 1684fab: nova.optimizations[].fabric = { fabric: the core Fabric, preset: {id, rev} (rev an
// integer ≥ 0) or null }. Inside the block both are required; the block itself is optional. nova.schemaVersion stays 1.
// - Written when the result of «Ottimizza disegno» (strada A, «r/A») is applied, in the entry r writes, in the same
//   Undo step: applied by 0 (actionReplacement) or by r («Applica lo stesso»). A copy of doc.fabric and of
//   nova.fabricPreset at that moment. Only valid blocks: a fabric the standard does not know writes no block; a
//   preset that is not {id: string, rev: integer ≥ 0} is written as null.
// - «De-ottimizza» removes it with its entry (r). An entry without it (a file from before): no notice, no error.
// - The notice «fabric changed»: on an optimized design whose fabric, preset id or preset rev differ from the record
//   (piece by piece), when the fabric changes and when a file opens. «Ottimizza di nuovo»: De-ottimizza, then
//   Ottimizza, each with its usual confirmation. «Chiudi» closes it. The embroidery does not change: only a notice.

import { createRoot } from "react-dom/client";
import { Dialog } from "../../components/ui";
import { FABRICS } from "../../lib/materials";
import { useStore } from "../../store";
import type { Fabric, StitchDocument } from "../../types";
import { replaceAction } from "./actionReplacement";
import { on } from "./events";
import { t } from "./i18n";
import { deoptimizeFor } from "./optimizeButton";

export interface FabricRecord {
  fabric: Fabric;
  preset: { id: string; rev: number } | null;
}

/** The algorithm of «Ottimizza disegno» on strada A (r's ALGORITHM_A). */
const STRADA_A = "r/A";

type Entry = { id?: unknown; algorithm?: unknown; status?: unknown; fabric?: unknown; before?: { objects?: { id?: unknown }[] } };
const entriesOf = (doc: StitchDocument): Entry[] => {
  const list = (doc.nova as { optimizations?: unknown } | undefined)?.optimizations;
  return Array.isArray(list) ? (list.filter((x) => x && typeof x === "object") as Entry[]) : [];
};

const validPreset = (p: unknown): FabricRecord["preset"] => {
  const x = p as { id?: unknown; rev?: unknown } | null | undefined;
  return x && typeof x === "object" && typeof x.id === "string" && Number.isInteger(x.rev) && (x.rev as number) >= 0 ? { id: x.id, rev: x.rev as number } : null;
};

/** The design's fabric now, as the standard's block; null when the fabric is not one the standard knows. */
export function fabricRecordOf(doc: StitchDocument): FabricRecord | null {
  if (!FABRICS.some((f) => f.id === doc.fabric)) return null;
  return { fabric: doc.fabric, preset: validPreset(doc.nova?.fabricPreset) };
}

/** The entries of strada A that `after` has and `before` had not, made from `before` (their «before» is its objects),
 *  without the block: they get the fabric of `after`. Anything else: `after` itself. */
export function withFabricRecord(before: StitchDocument, after: StitchDocument): StitchDocument {
  const had = new Set(entriesOf(before).map((x) => x.id));
  const ids = new Set(before.objects.map((o) => o.id));
  const fresh = (x: Entry) =>
    x.algorithm === STRADA_A && x.fabric === undefined && !had.has(x.id) && Array.isArray(x.before?.objects) && x.before.objects.every((o) => ids.has(o.id as string));
  const list = entriesOf(after);
  if (!list.some(fresh)) return after;
  const record = fabricRecordOf(after);
  if (!record) return after;
  const optimizations = list.map((x) => (fresh(x) ? { ...x, fabric: { fabric: record.fabric, preset: record.preset ? { ...record.preset } : null } } : x));
  return { ...after, nova: { ...after.nova, optimizations } as StitchDocument["nova"] };
}

/** On an optimized design, whether the fabric now differs from the one recorded (fabric, preset id, preset rev).
 *  No record (a file from before): false. */
export function fabricChanged(doc: StitchDocument): boolean {
  const x = [...entriesOf(doc)].reverse().find((e) => e.algorithm === STRADA_A && e.status === "optimized");
  const rec = x?.fabric as FabricRecord | undefined;
  if (!rec || typeof rec !== "object") return false;
  const now = { fabric: doc.fabric, preset: validPreset(doc.nova?.fabricPreset) };
  return rec.fabric !== now.fabric || (rec.preset?.id ?? null) !== (now.preset?.id ?? null) || (rec.preset?.rev ?? null) !== (now.preset?.rev ?? null);
}

const fabricKey = (doc: StitchDocument) => JSON.stringify([doc.fabric, doc.nova?.fabricPreset ?? null]);

/** «Ottimizza di nuovo»: De-ottimizza (its confirmation), then, if the design is no longer optimized, Ottimizza (its
 *  confirmation). */
export async function optimizeAgain(): Promise<void> {
  const de = deoptimizeFor(useStore.getState().doc);
  if (de) {
    await de.run();
    if (deoptimizeFor(useStore.getState().doc)) return;
  }
  await replaceAction("optimizeOrder");
}

type Opener = () => Promise<boolean>;
let opener: Opener | null = null;
/** Tests: answer instead of the window (true: «Ottimizza di nuovo»; null: the window again). */
export function setFabricNoticeOpener(o: Opener | null): void {
  opener = o;
}

/** The notice: the text, «Ottimizza di nuovo» and «Chiudi» (Esc and × too). */
export function FabricNotice({ onAnswer }: { onAnswer: (again: boolean) => void }) {
  return (
    <Dialog
      title={t("core.fabric.title")}
      nova="core"
      onClose={() => onAnswer(false)}
      footer={
        <>
          <button className="btn" data-nova-anchor="core.fabric.again" onClick={() => onAnswer(true)}>
            {t("core.fabric.again")}
          </button>
          <button className="btn primary" data-nova-anchor="core.fabric.close" autoFocus onClick={() => onAnswer(false)}>
            {t("core.fabric.close")}
          </button>
        </>
      }
    >
      <p style={{ margin: 0, maxWidth: 460, lineHeight: 1.45 }}>{t("core.fabric.changed")}</p>
    </Dialog>
  );
}

let open = false;
function openWindow(): Promise<boolean> {
  if (typeof document === "undefined") {
    useStore.getState().toast(t("core.fabric.changed"), "info");
    return Promise.resolve(false);
  }
  const host = document.createElement("div");
  host.dataset.nova = "core";
  document.body.appendChild(host);
  const root = createRoot(host);
  return new Promise((resolve) => {
    const answer = (again: boolean) => {
      setTimeout(() => {
        root.unmount();
        host.remove();
      }, 0);
      resolve(again);
    };
    root.render(<FabricNotice onAnswer={answer} />);
  });
}

/** The notice once (not a second while one is open); «Ottimizza di nuovo» runs optimizeAgain. */
export async function tellFabricChanged(): Promise<void> {
  if (open) return;
  open = true;
  let again: boolean;
  try {
    again = await (opener ?? openWindow)();
  } finally {
    open = false;
  }
  if (again) await optimizeAgain().catch((e) => console.error("nova: «Ottimizza di nuovo» failed", e));
}

/** Started once at start (bridge): the record at the apply, the notice on a change of fabric and on opening. */
export function installFabricRecord(): () => void {
  const unsub = useStore.subscribe((s, prev) => {
    if (s.doc === prev.doc) return;
    // a result applied (a new Undo step from the design before): the record in the entry, in that same step
    if (s.past[s.past.length - 1] === prev.doc) {
      const doc = withFabricRecord(prev.doc, s.doc);
      if (doc !== s.doc) {
        useStore.setState({ doc });
        return;
      }
    }
    if (fabricKey(s.doc) !== fabricKey(prev.doc) && fabricChanged(s.doc)) void tellFabricChanged();
  });
  const off = on("doc.loaded", () => {
    if (fabricChanged(useStore.getState().doc)) void tellFabricChanged();
  });
  return () => {
    unsub();
    off();
  };
}
