// Barra a sinistra (rev 2329/2332, punto 4; scelta del decisore umano: B, tutto icone): «Sequenza» and «Problemi»
// the same way, as icons. The Issues tab shows an icon and its count; its name is the tab's aria-label (and the
// tooltip keeps Filum's text), as the Sequence tab's.
//   bi.1 it and en: the Issues tab draws an icon and no written name; aria-label = its name, title = its tooltip;
//   bi.2 with problems, the count next to the icon;
//   bi.3 the Sequence tab stays an icon with its name as title and aria-label (both tabs alike).

import { check, done } from "../core/testkit";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ListOrdered } from "lucide-react";
import { emptyDoc, useStore } from "../../store";
import type { DesignObject, StitchDocument } from "../../types";
import { registerPanel } from "../core/registry";
import { setLanguage, t as coreT } from "../core/i18n";
import { t } from "../i18n/filum";
import { computeIssues } from "../../lib/issues";
import { OutlinePanel } from "../../components/Panels";

const off = registerPanel({ id: "b.sequence", module: "b", title: "b.title", icon: ListOrdered, fixed: true, render: () => createElement("p", null, "SEQUENZA") });
const show = (doc: StitchDocument) => {
  useStore.setState({ doc, outlineTab: "b.sequence", plan: null } as never);
  Object.assign(useStore.getInitialState(), { doc, outlineTab: "b.sequence", plan: null });
  return renderToStaticMarkup(createElement(OutlinePanel, { side: "left", mainRef: { current: null } as never }));
};
const tabOf = (html: string, test: (b: string) => boolean) => [...html.matchAll(/<button[^>]*role="tab"[^>]*>.*?<\/button>/g)].map((m) => m[0]).find(test) ?? "";
const visible = (b: string) => b.replace(/<span class="count">.*?<\/span>/, "").replace(/<[^>]+>/g, "").trim();

const tiny = (id: string, x: number): DesignObject => ({
  id, name: id, thread: "T1", visible: true, locked: false,
  paths: [{ closed: true, nodes: [[x, 0], [x + 0.2, 0], [x + 0.2, 0.2], [x, 0.2]].map((p) => ({ p: p as [number, number] })) }],
  stitch: { type: "fill", angle: 0, spacing: 0.4, stitchLength: 3, underlay: false } as unknown as DesignObject["stitch"],
  trimAfter: false, stopAfter: false,
});

for (const lang of ["it", "en"] as const) {
  setLanguage(lang);
  const html = show({ ...emptyDoc() });
  const name = t("filum.pannelli.issues");
  const issues = tabOf(html, (b) => !/data-nova=/.test(b));
  check(/<svg/.test(issues) && visible(issues) === "", `bi.1 ${lang}: the Issues tab is an icon, no written name (${visible(issues) || "—"})`);
  check(issues.includes(`aria-label="${name}"`) && issues.includes(`title="${t("filum.pannelli.problems_that_would_sew_badly")}"`), `bi.1 ${lang}: «${name}» as aria-label, Filum's tooltip as title`);
  const seq = tabOf(html, (b) => /data-nova="b"/.test(b));
  check(/<svg/.test(seq) && visible(seq) === "" && seq.includes(`aria-label="${coreT("b.title")}"`), `bi.3 ${lang}: Sequence an icon too, its name as aria-label`);
}
setLanguage("it");
const doc: StitchDocument = { ...emptyDoc(), threads: [{ id: "T1", name: "Rosso", color: "#cc0000", brand: "", code: "" }], objects: [tiny("a", 0), tiny("b", 10)] };
const n = computeIssues(doc, null).filter((i) => i.level !== "info").length;
const issues = tabOf(show(doc), (b) => !/data-nova=/.test(b));
check(n > 0 && issues.includes(`<span class="count">${n}</span>`) && /<svg/.test(issues), `bi.2 with ${n} problems: the count next to the icon`);
off();
done("barra a sinistra — tutto icone");
