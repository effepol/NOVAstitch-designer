// Module q (rev 2782), q.241: the same colour of different letters is sewn together. It defends what makes it safe: each
// letter keeps its own order, nothing is lost, letters that touch and appliques are left alone.

import { check, done } from "../core/testkit";
import type { DesignObject } from "../../types";
import { satin } from "./fontkit";
import { lettersOf } from "./lettering";
import { sameColours } from "./sameColours";

type Part = [thread: string, stop?: boolean];
/** Letters side by side, `step` mm apart, 10 mm wide. */
const word = (letters: Part[][], step = 14) =>
  letters.flatMap((parts, n) =>
    parts.map(([thread, stopAfter], i) => ({ ...satin(`${n + 1}${i}`, n * step, 0, n * step + 10, 0, 3), thread, stopAfter: !!stopAfter, trimAfter: false, text: { letter: n + 1, glyph: String(n) } }) as unknown as DesignObject),
  );
const read = (o: DesignObject[]) => o.map((x) => `${x.text!.letter}${x.thread}${x.stopAfter ? "!" : ""}`).join(" ");
const changes = (o: DesignObject[]) => o.filter((x, i) => i && x.thread !== o[i - 1].thread).length;
const is = (what: string, got: string, want: string) => check(got === want, `q.241 ${what}: ${got}${got === want ? "" : ` not ${want}`}`);

const patch: Part[] = [["a"], ["a"], ["b"], ["c"]];
const two = word([patch, patch]);
const sewn = sameColours(two);
is("two figures of three colours", read(sewn), "1a 1a 2a 2a 1b 2b 1c 2c");
check(sewn.filter((o) => o.trimAfter).length === 3 && changes(sewn) === 2, "q.241 …cut on the way to the next figure, two changes");
check(lettersOf(sewn)!.every((l, i) => l.objs.map((o) => o.id).join() === two.filter((o) => o.text!.letter === i + 1).map((o) => o.id).join()), "q.241 …each figure still has all its pieces, in its order");
const crossed = sameColours(word([[["a"], ["b"]], [["b"], ["a"]]]));
check([1, 2].every((n) => read(crossed.filter((o) => o.text!.letter === n)) === (n === 1 ? "1a 1b" : "2b 2a")) && changes(crossed) === 2, `q.241 colours in another order: never out of a letter's own: ${read(crossed)}`);
is("a colour that comes back stays where it is", read(sameColours(word([[["a"], ["b"], ["a"]], [["a"], ["b"], ["a"]]]))), "1a 2a 1b 2b 1a 2a");
const close = word([patch, patch], 8);
check(sameColours(close) === close, "q.241 letters that touch: as they are");
const cloth = word([patch, [["a", true], ["b"], ["c"]]]);
check(sameColours(cloth) === cloth, "q.241 one letter with a stop for its cloth: the lettering as it is");
const plain = word([[["a"], ["a"]], [["a"]]]);
check(sameColours(plain) === plain, "q.241 one colour: as it is");
done("the same colours sewn together");
