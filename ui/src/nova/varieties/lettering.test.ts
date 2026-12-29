// Module q (rev 2791), q.243: the variety of a lettering stays when its letters are laid out again. It defends the way it is
// kept, on the letters themselves (nova.edited) and in no field of the file: whoever changes that record breaks it here.

import { check, done } from "../core/testkit";
import { satin } from "../font-creator/fontkit";
import type { DesignObject } from "../../types";
import { keepVariety } from "./lettering";
import { patchObject, varietyPatch, type Variety } from "./varieties";

const letters = (n: number, own: object = {}): DesignObject[] =>
  Array.from({ length: n }, (_, i) => {
    const o = satin(`c${i}`, i * 10, 0, i * 10, 12, 6);
    return { ...o, stitch: { ...o.stitch, ...own }, text: { group: "g", letter: i + 1 } } as unknown as DesignObject;
  });
const read = (o: DesignObject) => JSON.stringify((o.stitch as { splitLengthPattern?: number[] }).splitLengthPattern);
const braid: Variety = { id: "x", name: { it: "x", en: "x" }, type: "satin", values: { splitLengthPattern: [3], splitOffsetPattern: [0, 0.5] } };
const given = letters(3).map((o) => patchObject(o, varietyPatch("satin", braid)));

const longer = keepVariety(given, letters(5));
check(longer.every((o) => read(o) === "[3]"), "q.243 five letters where there were three: all have it");
check(keepVariety(longer, letters(2)).every((o) => read(o) === "[3]"), "q.243 …and again after that");
const like = keepVariety(given, letters(2, { splitLengthPattern: [3], splitOffsetPattern: [0, 0.5] }));
check(keepVariety(like, letters(2)).every((o) => read(o) === "[3]"), "q.243 through a font that has the same of its own: still the person's");
const plain = longer.map((o) => patchObject(o, varietyPatch("satin", null)));
check(keepVariety(plain, letters(4)).every((o) => read(o) === undefined), "q.243 «Normale» takes it away for good");
const fonts = letters(3, { splitLengthPattern: [4] });
const next = letters(4);
check(keepVariety(fonts, next) === next, "q.243 a font's own pattern is not the person's: it does not follow");
const one = letters(3).map((o, i) => (i ? o : patchObject(o, varietyPatch("satin", braid))));
check(keepVariety(one, letters(4)).every((o) => read(o) === undefined), "q.243 one letter changed alone does not change the others");
done("the variety of a lettering");
