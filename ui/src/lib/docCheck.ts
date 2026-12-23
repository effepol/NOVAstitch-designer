// A design read from a file or the autosave, made safe to load: the fields
// every part of the app reads are there and of the right kind. Objects that
// can't be drawn at all are left out (and counted).

import { t } from "../nova/i18n/filum";
import type { DesignObject, StitchDocument } from "../types";
import { defaultDesignOptions } from "./geometry";

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const finite2 = (v: unknown) => Array.isArray(v) && v.length >= 2 && Number.isFinite(v[0]) && Number.isFinite(v[1]);

function usable(o: unknown): o is DesignObject {
  if (!isObj(o) || typeof o.id !== "string" || !o.id) return false;
  if (!Array.isArray(o.paths) || !isObj(o.stitch) || typeof o.stitch.type !== "string") return false;
  return o.paths.every((sp) => isObj(sp) && Array.isArray(sp.nodes) && sp.nodes.every((n) => isObj(n) && finite2(n.p)));
}

/**
 * NOVAstitch (module m, B14) (decision rev 2385): opening adds nothing the file did not have. The design reads an
 * absent visible as visible and an absent locked as not locked (every part of the app reads them so), and the
 * object remembers which of the two were absent: saving (nova/format/serialize.ts) leaves them out while they
 * still have that value. A symbol: copied with the object ({ ...o }), never written (JSON leaves it out).
 */
export const ABSENT_ON_OPEN = Symbol("absentOnOpen");
export type AbsentField = "visible" | "locked";
function withAbsent<T extends object>(raw: object, o: T): T {
  const absent = (["visible", "locked"] as const).filter((k) => !(k in raw));
  return absent.length ? Object.assign(o, { [ABSENT_ON_OPEN]: absent }) : o;
}

/**
 * NOVAstitch (module m, B14): a design that comes back from a worker (a structured copy: «Ottimizza disegno», the
 * brother) has lost what its objects remember; they get it back from `before` by id, a visit by its visitOf.
 * Objects that keep it, or had none, are the same objects (0's review of #516).
 */
export function keepAbsent(before: StitchDocument, after: StitchDocument): StitchDocument {
  const had = new Map<string, AbsentField[]>();
  for (const o of before.objects) {
    const a = (o as { [ABSENT_ON_OPEN]?: AbsentField[] })[ABSENT_ON_OPEN];
    if (a) had.set(o.id, a);
  }
  if (!had.size) return after;
  let changed = false;
  const objects = after.objects.map((o) => {
    if (ABSENT_ON_OPEN in o) return o;
    const a = had.get(o.id) ?? (o.visitOf ? had.get(o.visitOf) : undefined);
    if (!a) return o;
    changed = true;
    return Object.assign({ ...o }, { [ABSENT_ON_OPEN]: a });
  });
  return changed ? { ...after, objects } : after;
}

/**
 * `raw` on top of `base` (an empty design): null when it isn't a design at
 * all, else the design and how many objects were left out.
 */
export function checkDoc(raw: unknown, base: StitchDocument): { doc: StitchDocument; dropped: number } | null {
  if (!isObj(raw) || !Array.isArray(raw.objects)) return null;
  const objects = raw.objects.filter(usable).map((o) => withAbsent(o, {
    ...o,
    // NOVAstitch (module m, B11): no name in the file stays no name (an empty one in the design, dropped again on
    // saving, nova/format/serialize.ts); the list shows type and number through t() (lib/objectName.ts)
    name: typeof o.name === "string" ? o.name : "",
    visible: o.visible !== false,
    locked: !!o.locked,
  }));
  // unique ids (a hand-edited or merged file may repeat one)
  const seen = new Set<string>();
  const unique = objects.filter((o) => !seen.has(o.id) && !!seen.add(o.id));
  const threads = Array.isArray(raw.threads) ? raw.threads.filter((t) => isObj(t) && typeof t.id === "string" && typeof t.color === "string") : [];
  const doc = {
    ...base,
    ...raw,
    objects: unique,
    threads: threads as StitchDocument["threads"],
    machine: { ...base.machine, ...(isObj(raw.machine) ? raw.machine : {}) },
    hoop: isObj(raw.hoop) && Number.isFinite(raw.hoop.width) && Number.isFinite(raw.hoop.height) ? (raw.hoop as unknown as StitchDocument["hoop"]) : base.hoop,
  } as StitchDocument;
  // options: as saved over the defaults (an older file lacks newer ones); none saved: left out,
  // so the panels show the defaults (`d.options ?? defaultDesignOptions()`)
  if (isObj(raw.options)) doc.options = { ...defaultDesignOptions(), ...base.options, ...raw.options } as StitchDocument["options"];
  else if (base.options) doc.options = base.options;
  else delete doc.options;
  // every object's thread exists (a missing one gets the first, or a default)
  if (!doc.threads.length && unique.length) doc.threads = [{ id: "t1", name: t("filum.messaggi.default_thread_name"), color: "#1f2a56", brand: "", code: "" } as StitchDocument["threads"][number]];
  const ids = new Set(doc.threads.map((t) => t.id));
  const known = (id: unknown): id is string => typeof id === "string" && ids.has(id);
  doc.objects = doc.objects.map((o) => {
    const fixed = known(o.thread) ? o : { ...o, thread: doc.threads[0].id };
    const t = fixed.text;
    if (!isObj(t)) return fixed;
    // a lettering's threads too: its colour, its edge colour, its font colours
    const thread = known(t.thread) ? t.thread : fixed.thread;
    const borderThread = known(t.borderThread) ? t.borderThread : thread;
    const palette = Array.isArray(t.palette) ? t.palette.map((id) => (known(id) ? id : thread)) : t.palette;
    if (thread === t.thread && borderThread === t.borderThread && (!Array.isArray(t.palette) || palette!.every((id, i) => id === t.palette![i]))) return fixed;
    return { ...fixed, text: { ...t, thread, borderThread, ...(palette ? { palette } : {}) } };
  });
  return { doc, dropped: raw.objects.length - unique.length };
}
