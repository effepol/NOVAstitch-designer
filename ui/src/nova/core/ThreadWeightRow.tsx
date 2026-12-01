// The weight of the selected objects' thread, in the right panel's thread
// section (module 0, decision of 30/11): it belongs to the thread; when other
// objects use that thread too, a new thread like it gets the new weight, for
// the selection only (nova/core/threadWeight.ts). Marked data-nova.

import { useStore } from "../../store";
import { THREAD_WEIGHTS } from "../../lib/materials";
import type { ThreadWeight } from "../../types";
import { Row } from "../../components/ui";
import { othersOnThread, setObjectsWeight, weightOfObject } from "./threadWeight";
import { t } from "./i18n";

export function ThreadWeightRow({ ids }: { ids: string[] }) {
  const doc = useStore((s) => s.doc);
  const objs = doc.objects.filter((o) => ids.includes(o.id) && doc.threads.some((x) => x.id === o.thread));
  if (!objs.length) return null;
  const ws = new Set(objs.map((o) => weightOfObject(doc, o)));
  const cur = ws.size === 1 ? [...ws][0] : null;
  const others = othersOnThread(doc, ids);
  return (
    <div data-nova="core" className="nova-thread-weight">
      <Row label={t("core.thread.weight")} title={t("core.thread.weight_title")}>
        <select
          className="select"
          value={cur ?? ""}
          onChange={(e) => e.target.value && useStore.getState().commit((d) => setObjectsWeight(d, ids, Number(e.target.value) as ThreadWeight))}
        >
          {cur === null && <option value="">{t("core.thread.weight_mixed")}</option>}
          {THREAD_WEIGHTS.map((w) => (
            <option key={w.weight} value={w.weight}>
              {t("core.thread.weight_no", { n: w.weight })}
            </option>
          ))}
        </select>
      </Row>
      {others > 0 && <p className="hint">{t("core.thread.weight_shared", { n: others })}</p>}
    </div>
  );
}
