// Lettering «a rami» (module k, 06/12): letters whose text.nova is equal but not the same object in memory
// (a .nsd opened: each object reads its own copy) are one lettering. sameValue compares plain objects
// key by key, deep, as it already did lists; a key set to undefined is the same as a key missing.

import { check, done } from "./testkit";
import { sameTextSpec, settleTexts } from "../../lib/textSettle";
import type { TextSpec } from "../../lib/text";
import { specKey } from "../../lib/textOps";
import type { DesignObject } from "../../types";

const spec = (nova: unknown): TextSpec =>
  ({
    group: "g",
    content: "ab",
    font: "emb:test",
    size: 10,
    letterSpacing: 0,
    lineSpacing: 1,
    align: "left",
    arc: 0,
    rotation: 0,
    anchor: [0, 0],
    style: "fill",
    borderWidth: 1,
    fillAngle: 45,
    thread: "t",
    borderThread: "t",
    role: "glyph",
    nova,
  }) as TextSpec;
const nova = () => ({ ends: "near", manual: { "1": { char: "c", start: { piece: 0, t: 0.5 } } } });
const obj = (id: string, letter: number, t: TextSpec): DesignObject => ({
  id,
  name: id,
  thread: "t",
  visible: true,
  locked: false,
  paths: [],
  stitch: { type: "running", length: 2.5, tolerance: 0.2, repeats: 0, beanRepeats: 0, method: "running" } as unknown as DesignObject["stitch"],
  trimAfter: false,
  stopAfter: false,
  text: { ...t, letter, glyph: "c" },
});

check(sameTextSpec(spec(nova()), spec(nova())), "nova equal in two copies: the same lettering");
check(sameTextSpec(spec({ ends: "near", split: undefined }), spec({ ends: "near" })), "a key set to undefined is the same as a key missing");
check(!sameTextSpec(spec({ ends: "near" }), spec({ ends: "far" })), "nova different: not the same lettering");
check(!sameTextSpec(spec(nova()), spec({ ...nova(), manual: { "1": { char: "c", start: { piece: 0, t: 0.75 } } } })), "a start moved deep inside: not the same");
check(!sameTextSpec(spec({ ends: "near" }), spec({ ends: "near", link: "join" })), "a key more: not the same");
check(!sameTextSpec(spec({ manual: { "1": { char: "c" } } }), spec({ manual: [{ char: "c" }] })), "an object and a list are not the same");
// after opening a .nsd: every letter its own copy; one letter edited (as the panel does): still one lettering
const before = { objects: [obj("a", 1, spec(nova())), obj("b", 2, spec(nova()))] };
const after = { objects: [{ ...before.objects[0], thread: "u" }, before.objects[1]] };
const settled = settleTexts(after, before);
check(settled === after && settled.objects.every((o) => o.text?.group === "g"), "settleTexts keeps the lettering (nova in copies)");
check(settleTexts(before) === before, "a whole check of the lettering: unchanged");

// the layout cache's key (textOps): nova counts, deep; key order and copies don't
check(specKey(spec({ ends: "near" })) !== specKey(spec({ ends: "far" })), "specKey: another nova, another key");
check(specKey(spec(nova())) !== specKey(spec({ ...nova(), manual: { "1": { char: "c", start: { piece: 0, t: 0.75 } } } })), "specKey: a start moved by hand, another key");
check(specKey(spec({ ends: "near", link: "join" })) === specKey(spec({ link: "join", ends: "near" })), "specKey: the order of the keys doesn't count");
check(specKey({ ...spec(undefined), letter: 1, glyph: "a", colorIndex: 0 }) === specKey({ ...spec(undefined), letter: 2, glyph: "b", colorIndex: 1 }), "specKey: the per-letter fields left out");
check(specKey(spec(undefined)) !== specKey({ ...spec(undefined), size: 11 }) && specKey({ ...spec(undefined), anchor: [1, 2] }) !== specKey({ ...spec(undefined), anchor: [2, 1] }), "specKey: the other fields count, lists in order");

done("nova uguale in copie");
