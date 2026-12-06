// uid() without collisions (module p's report, 06/12): many objects made in the same millisecond (module
// m's Split and direct pieces) could get the same id — time plus 4 random characters. Now a counter of the
// session keeps every id of a session different; ids stay opaque (letters and digits after the prefix).

import { check, done } from "./testkit";
import { uid } from "../../lib/geometry";

const N = 100_000;
const ids = Array.from({ length: N }, () => uid());
check(new Set(ids).size === N, `${N} ids in a row, all different (${new Set(ids).size})`);
check(ids.every((id) => /^o[0-9a-z]+$/.test(id)), "letters and digits after the prefix (an XML id, as before)");
const g = Array.from({ length: 1000 }, () => uid("g"));
check(g.every((id) => id.startsWith("g")) && new Set([...g, ...ids]).size === N + 1000, "the prefix kept; different prefixes never meet");
// two sessions in the same millisecond: the random part tells them apart
const a = uid();
const b = uid();
check(a !== b && a.length >= 10 && b.length >= 10, "opaque ids of a reasonable length");

done("uid senza collisioni");
