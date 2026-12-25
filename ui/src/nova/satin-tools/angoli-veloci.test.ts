// Module m, B65 and B67 (PR piccola A): the corner buttons and the preview do not work the corners out again at every
// change of the design. Measured in the real window after a change of a tribal's line (B64): 2.45 s in the buttons
// (CornerButtons) and 0.8 s in the preview (the lines the corners' types made), the same corners each time. The
// corners and their types depend only on the shape the group was made from (or the satin) and on its lines, not on
// its pieces: they are kept by those.
//
// av.1 on the bench's corner files: the corners' types worked out once; a design where only the pieces changed (the
//      brother's route: new ids, the record copied) or another object changed gives them again without working them
//      out, the same as worked out anew; a line changed works them out again.
// av.2 the texts found by w (B67): «Dividi e dirigi» and «Direzioni» say a line is clicked before its end is dragged
//      (it, en); the group's hint fits the line at the bottom (125 characters).

import { check, done } from "../core/testkit";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import type { DesignObject, StitchDocument } from "../../types";
import { readProject } from "../format/read";
import { clearCornerMemory, cornerTypes, cornerTypesMade } from "./corners";
import itTexts from "./it.json";
import enTexts from "./en.json";

const ANGOLI = path.join(process.cwd(), "src", "nova", "satin-tools", "angoli-banco");
const files = readdirSync(ANGOLI).filter((f) => f.endsWith(".nsd")).sort();
let seen = 0;
for (const f of files) {
  const d = readProject(f, readFileSync(path.join(ANGOLI, f))).doc;
  const ids = [...(d.nova?.splitGroups ?? []).map((g) => g.pieceIds[0]), ...d.objects.filter((o) => o.stitch.type === "satin" && !o.group).map((o) => o.id)];
  for (const id of ids) {
    clearCornerMemory();
    const n0 = cornerTypesMade();
    const first = JSON.stringify(cornerTypes(d, id));
    if (first === "[]") continue;
    seen++;
    const g = (d.nova?.splitGroups ?? []).find((x) => x.pieceIds.includes(id));
    // the brother's route: the record copied as a worker copies it, the group's objects with new ids
    let other: StitchDocument;
    let otherId = id;
    if (g) {
      const rename = (x: string) => `${x}b`;
      const rec = { ...structuredClone(g), pieceIds: g.pieceIds.map(rename), linkIds: g.linkIds.map(rename), ...(g.contourUnderlayIds ? { contourUnderlayIds: g.contourUnderlayIds.map(rename) } : {}) };
      other = { ...d, objects: d.objects.map((o) => (o.group === g.id ? { ...o, id: rename(o.id) } : o)), nova: { ...d.nova!, splitGroups: d.nova!.splitGroups!.map((x) => (x.id === g.id ? rec : x)) } };
      otherId = rename(id);
    } else {
      // another object changed: a copy of the design with a new object
      const extra: DesignObject = { ...structuredClone(d.objects[0]), id: "altro", name: "altro" };
      other = { ...d, objects: [...d.objects, extra] };
    }
    const again = JSON.stringify(cornerTypes(other, otherId));
    check(cornerTypesMade() - n0 === 1, `av.1 ${f} ${g ? "group" : "satin"}: ${g ? "the brother's route" : "another object changed"}, the corners not worked out again (${cornerTypesMade() - n0})`);
    clearCornerMemory();
    check(again === first && JSON.stringify(cornerTypes(other, otherId)) === first, `av.1 ${f}: the same as worked out anew`);
    // a line changed: worked out again
    const n1 = cornerTypesMade();
    let changed: StitchDocument;
    if (g) changed = { ...other, nova: { ...other.nova!, splitGroups: other.nova!.splitGroups!.map((x) => (x.id === g.id ? { ...x, rungs: x.rungs.slice(0, -1), cuts: x.rungs.length ? x.cuts : x.cuts.slice(0, -1) } : x)) } };
    else changed = { ...other, objects: other.objects.map((o) => (o.id === id ? { ...o, stitch: { ...o.stitch, guides: [] } as DesignObject["stitch"] } : o)) };
    cornerTypes(changed, otherId);
    check(cornerTypesMade() - n1 === 1, `av.1 ${f}: a line changed, worked out again`);
  }
}
check(seen >= 4, `av.1 satins and groups with corners on the bench (${seen})`);

// --- av.2 the texts ---------------------------------------------------------------------------------------------------
const T = { it: itTexts as Record<string, string>, en: enTexts as Record<string, string> };
const click = { it: /\bclic\b/, en: /\bclick\b/ };
const dot = { it: /pallino|capo|mezzo/, en: /dot|end|middle/ };
for (const k of ["m.hint.split.group", "m.tool.split", "m.tool.directions"]) {
  for (const lang of ["it", "en"] as const) {
    const s = T[lang][k];
    const c = s.search(click[lang]);
    // the click comes before the end is dragged: «clic sulla linea, poi trascina il pallino»
    const after = c >= 0 ? s.slice(c) : "";
    check(c >= 0 && dot[lang].test(after), `av.2 ${k} (${lang}): a click on the line before its end is dragged («${s}»)`);
  }
}
check(T.it["m.hint.split.group"].length <= 125 && T.en["m.hint.split.group"].length <= 125, `av.2 m.hint.split.group fits the line at the bottom (${T.it["m.hint.split.group"].length}, ${T.en["m.hint.split.group"].length})`);

done("Angoli: i bottoni e l'anteprima non rifanno gli angoli; i testi del clic (B65, B67)");
