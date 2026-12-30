// The weight of the selected objects' thread, in the right panel's thread
// section (module 0, decision of 30/11): it belongs to the thread; when other
// objects use that thread too, a new thread like it gets the new weight, for
// the selection only (nova/core/threadWeight.ts). Marked data-nova.

import { useStore } from "../../store";
import { Row } from "../../components/ui";
import { othersOnThread, setObjectsChoice } from "./threadWeight";
import { choiceOfThread, choiceText, THREAD_CHOICES } from "./yarns";
import { t } from "./i18n";

export function ThreadWeightRow({ ids }: { ids: string[] }) {
  const doc = useStore((s) => s.doc);
  const objs = doc.objects.filter((o) => ids.includes(o.id) && doc.threads.some((x) => x.id === o.thread));
  if (!objs.length) return null;
  // NOVAstitch (module m, B174): a weight number or a list entry (Serafil 200/2, after No. 75)
  const of = objs.map((o) => choiceOfThread(doc, doc.threads.find((x) => x.id === o.thread)));
  const ws = new Set(of.map((c) => c.key));
  const cur = ws.size === 1 ? [...ws][0] : null;
  const other = cur !== null && !THREAD_CHOICES.some((c) => c.key === cur) ? of[0] : null;
  const others = othersOnThread(doc, ids);
  return (
    <div data-nova="core" className="nova-thread-weight">
      <Row label={t("core.thread.weight")} title={t("core.thread.weight_title")}>
        <select
          className="select"
          value={cur ?? ""}
          onChange={(e) => e.target.value && useStore.getState().commit((d) => setObjectsChoice(d, ids, e.target.value))}
        >
          {cur === null && <option value="">{t("core.thread.weight_mixed")}</option>}
          {other && <option value={other.key}>{choiceText(other, (n) => t("core.thread.weight_no", { n }))}</option>}
          {THREAD_CHOICES.map((c) => (
            <option key={c.key} value={c.key}>
              {c.label ? t("core.thread.yarn", { name: c.label }) : t("core.thread.weight_no", { n: c.weight })}
            </option>
          ))}
        </select>
      </Row>
      {others > 0 && <p className="hint">{t("core.thread.weight_shared", { n: others })}</p>}
    </div>
  );
}
