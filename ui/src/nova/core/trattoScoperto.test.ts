// The human decision-maker's rule (board B246, rev 2465, 2893, 2896): «Cucitura dritta fino a» is asked in one place.
// - u.1 no other file of ours compares a length with it, nor makes it longer or shorter;
// - u.2 up to it the thread is sewn, beyond it is cut; the limit is the design's, 3 mm when it has none;
// - u.3 two passages in a row are one stretch, a point covered in between makes two.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { isOver, limitOf, stretchCounter, tooFar } from "./trattoScoperto";
import { check, done } from "./testkit";

{
  const root = path.join(process.cwd(), "src", "nova");
  const all = (dir: string): string[] => readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? all(path.join(dir, d.name)) : [path.join(dir, d.name)]));
  const files = all("").filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f) && f !== path.join("core", "trattoScoperto.ts"));
  // a comparison sign (not an arrow) and the number on the same side of it, a sum with the number, the larger or smaller of the two
  const bad = /(?:(?<!=)[<>]=?\s(?:[^;&|=?]|\?\.)*\bsewThrough\b(?!\s*[?:]))|(?:\bsewThrough\)*\s(?:[<>+*-]|>=|<=)\s)|(?:Math\.(?:max|min)\([^)]*\bsewThrough\b)/;
  const found = files.flatMap((f) => readFileSync(path.join(root, f), "utf8").split("\n").flatMap((l, k) => (!/^\s*(?:\/\/|\*|\/\*)/.test(l) && bad.test(l.replace(/\s\/\/.*$/, "")) ? [`${f}:${k + 1}`] : [])));
  check(!found.length, `u.1 no other file compares a length with «Sew straight up to» (${found.join(", ") || "none"}, ${files.length} files)`);
}
{
  const d = (sewThrough?: number) => ({ machine: { sewThrough } });
  check(!isOver(3, limitOf(d())) && isOver(3.01, limitOf(null)) && tooFar([0, 0], [3, 4], limitOf(d(4.9))) && !tooFar([0, 0], [3, 4], limitOf(d(5))), "u.2 sewn up to the limit, cut beyond it; the design's own, else 3 mm");
}
{
  const one = stretchCounter(3), two = stretchCounter(3);
  one.add([0, 0], [2, 0], 2, 0, 1); one.add([2, 0], [4, 0], 2, 1, 2); one.end();
  two.add([0, 0], [2, 0], 2, 0, 1); two.end(); two.add([2, 0], [4, 0], 2, 1, 2); two.end();
  check(one.list.length === 1 && one.list[0].over && one.list[0].length === 4 && two.list.length === 2 && two.list.every((s) => !s.over), "u.3 two passages in a row are one stretch; covered in between, two");
}
done("tratto scoperto");
