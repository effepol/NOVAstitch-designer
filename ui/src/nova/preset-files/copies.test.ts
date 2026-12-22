// Module q: the copies of presets inside a design (SPEC §15): only the exact
// revision the design names, never another one.

import { check, done } from "../core/testkit";
import { emptyDoc } from "../../store";
import type { DesignObject, StitchDocument } from "../../types";
import { presetRefs, setPresetSource, withPresetCopies } from "./copies";
import type { Preset } from "./types";

const preset = (id: string, rev: number, name = id): Preset => ({ type: "variety", id, rev, name, data: { type: "fill", offsetPattern: [0, rev / 10] } });
/** A design whose objects refer to these presets, with these copies in it. */
const design = (refs: { id: string; rev: number }[], presets?: Preset[], nova = {}): StitchDocument =>
  ({ ...emptyDoc(), nova: { schemaVersion: 1, ...nova }, objects: refs.map((r, i) => ({ id: `o${i}`, nova: { varietyPreset: r } }) as unknown as DesignObject), ...(presets ? { presets } : {}) }) as StitchDocument;
const copies = (d: StitchDocument) => (withPresetCopies(d) as { presets?: Preset[] }).presets?.map((p) => `${p.id} ${p.rev} ${p.name}`).join() ?? "none";

let mine: Preset[] = [];
const off = setPresetSource(() => mine, (id) => id.startsWith("base."));

mine = [preset("a", 3)];
check(copies(design([{ id: "a", rev: 3 }])) === "a 3 a", "the revision named, which the person has: copied");
mine = [preset("a", 4)];
const only4 = design([{ id: "a", rev: 3 }]);
check(copies(only4) === "none" && withPresetCopies(only4) === only4, "the person has another revision: no copy, the design as it was");
check(JSON.stringify(withPresetCopies(only4).objects) === JSON.stringify(only4.objects), "its reference and its values stay");
check(copies(design([{ id: "a", rev: 3 }], [preset("a", 3, "dentro")])) === "a 3 dentro", "the design's own copy of that revision stays, the person's newer one does not take its place");
check(copies(design([{ id: "a", rev: 3 }], [preset("a", 2, "dentro")])) === "none", "a copy of another revision in the design goes");
mine = [preset("a", 3, "mia")];
check(copies(design([{ id: "a", rev: 3 }], [preset("a", 2, "dentro")])) === "a 3 mia", "and the exact one takes its place, when the person has it");

const two = design([{ id: "a", rev: 4 }, { id: "a", rev: 3 }]);
check([...presetRefs(two).get("a")!].join() === "4,3" && copies(two) === "a 3 mia", "two revisions named: the one there is, whichever object names it");
mine = [preset("base.x", 1), preset("b", 1)];
check(copies(design([{ id: "base.x", rev: 1 }], [preset("b", 1)])) === "none", "no base preset, and nothing the design does not name");

const oldHoop = { hoopRef: { id: "a", name: "A" } };
mine = [preset("a", 3)];
check(copies(design([], undefined, oldHoop)) === "none" && copies(design([], [preset("a", 2, "dentro")], oldHoop)) === "a 2 dentro", "a hoop with no revision named: nothing is added, the copy in the design stays");
off();
done("module q, the copies in a design");
