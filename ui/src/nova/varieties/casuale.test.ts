// Module q (decisions of rev 2348 and B7, rev 2370): choosing a variety of the
// program, or «Normale», turns «Casuale» off, and then the choice is what is
// sewn. Nothing else changes: an object without «Casuale», a saved design
// opened again, «Casuale» turned on after the variety. Stitches of the engine.

import { check, done } from "../core/testkit";
import { useStore } from "../../store";
import type { DesignObject, StitchDocument } from "../../types";
import { runCommand } from "../core/commands";
import { nsdText } from "../format/serialize";
import { readProject } from "../format/read";
import { design, fill, fingerprint, obj, rails, satin, square } from "../sequence/corpus";
import { fullPlan } from "../sequence/dst";
import { installVarieties } from "./install";
import { SET_COMMAND } from "./Panel";
import { baseVarieties, NORMAL_ID, patchObject, randomOn, randomPatch, RANGE_KEYS, setVarietyList, varietyInUse, varietyPatch, type Patch, type Variety, type VarietyKind } from "./varieties";

const offAll = installVarieties();
setVarietyList(baseVarieties());
const sewn = (o: DesignObject) => fingerprint(fullPlan(design([o])));
const sewnDoc = (d: StitchDocument) => fingerprint(fullPlan(d));
const reopened = (d: StitchDocument) => readProject("a.nsd", new TextEncoder().encode(nsdText(d))).doc;
const stitch = (o: DesignObject) => o.stitch as unknown as Record<string, unknown>;
/** The choice as it was before: the ranges are not touched. */
const before = (kind: VarietyKind, v: Variety | null): Patch => {
  const p = varietyPatch(kind, v);
  for (const k of RANGE_KEYS[kind]) delete p[k];
  return p;
};

for (const kind of ["tatami", "satin"] as const) {
  const plain = kind === "tatami" ? obj("o", fill("tatami"), [square(10, 10, 40)]) : obj("o", satin({ width: 12 }), rails(10, 60, 20, 12));
  const random = patchObject(plain, randomPatch(kind, true, undefined, undefined, 7));
  check(randomOn(random.stitch, kind) && sewn(random) !== sewn(plain), `${kind}: «Casuale» sews its own way`);

  for (const v of [...baseVarieties().filter((x) => x.type === kind), null]) {
    const id = v?.id ?? NORMAL_ID;
    const name = `${kind}, ${id}`;
    const patch = varietyPatch(kind, v);
    // without «Casuale»: as before, to the byte
    const chosen = patchObject(plain, patch);
    const was = patchObject(plain, before(kind, v));
    check(JSON.stringify(chosen) === JSON.stringify(was) && sewn(chosen) === sewn(was), `${name}, on an object without «Casuale»: the same as before`);

    // with it: off, and what is sewn is the choice
    const on = patchObject(random, patch);
    const seed = kind === "tatami" ? "seed" : "randomSeed";
    check(!randomOn(on.stitch, kind) && varietyInUse(on.stitch, kind) === id && stitch(on)[seed] === 7, `${name}, on an object with «Casuale»: off, the choice in use, the seed kept`);
    check(sewn(on) === sewn(chosen) && sewn(on) !== sewn(random), `${name}: sews as on an object that never had it`);
    check(RANGE_KEYS[kind].every((k) => on.nova?.edited?.includes(`stitch.${k}`)), `${name}: recorded as the person's change`);

    // a saved design is not touched: neither the new way nor one that has both
    const both = design([patchObject(random, before(kind, v))]);
    const again = reopened(both);
    check(randomOn(again.objects[0].stitch, kind) && sewnDoc(again) === sewnDoc(both), `${name} saved with «Casuale» on before: opened again it has it still, the same stitches`);
    const now = design([on]);
    check(sewnDoc(reopened(now)) === sewnDoc(now) && !randomOn(reopened(now).objects[0].stitch, kind), `${name} saved now: opened again, the same stitches`);

    // «Casuale» turned on after the variety stays on
    const after = patchObject(on, randomPatch(kind, true));
    check(randomOn(after.stitch, kind) && sewn(after) !== sewn(on), `${name}, then «Casuale»: on`);
  }
}

// in the program: one Undo step, and Undo gives «Casuale» back
const st = () => useStore.getState();
const doc = design([patchObject(obj("o", fill("tatami"), [square(10, 10, 40)]), randomPatch("tatami", true, undefined, undefined, 7))]);
st().setDoc(doc, { history: false });
st().set({ past: [], future: [] });
runCommand(SET_COMMAND, { ids: ["o"], patch: varietyPatch("tatami", baseVarieties().find((v) => v.type === "tatami")!) });
check(st().past.length === 1 && !randomOn(st().doc.objects[0].stitch, "tatami"), "one Undo step");
st().undo();
check(JSON.stringify(st().doc.objects) === JSON.stringify(doc.objects), "Undo gives it back");

offAll();
done("a variety turns «Casuale» off");
