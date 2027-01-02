// NOVAstitch (module m, B148): the canvas counts the clicks where the browser gives 0 (Chromium's pointerdown):
//   dc.1 two quick presses at the same place: a double-click
//   dc.2 two slow presses: not a double-click
//   dc.3 two presses far apart: not a double-click
//   dc.4 where the browser counts, the count is its own, not counted twice
//   dc.5 the same event passed again (a press kept for later): the count it had, not one more
import { check, done } from "./testkit";
import { clickCounter, DOUBLE_CLICK_MS, DOUBLE_CLICK_PX } from "./clickCount";

const at = (t: number, x = 100, y = 100, detail = 0, button = 0) => ({ t, x, y, button, detail });

const a = clickCounter();
check(a.press(at(0)) === 1 && a.press(at(180, 101, 100)) === 2 && a.press(at(5000)) === 1, "dc.1 two quick presses at the same place: 2 (and a later one alone: 1)");
const b = clickCounter();
check(b.press(at(0)) === 1 && b.press(at(DOUBLE_CLICK_MS + 1)) === 1, `dc.2 two presses more than ${DOUBLE_CLICK_MS} ms apart: not a double-click`);
const c = clickCounter();
check(c.press(at(0)) === 1 && c.press(at(100, 100 + DOUBLE_CLICK_PX + 1, 100)) === 1, `dc.3 two presses more than ${DOUBLE_CLICK_PX} px apart: not a double-click`);
const d = clickCounter();
check(d.press(at(0, 100, 100, 1)) === 1 && d.press(at(150, 100, 100, 2)) === 2 && d.press(at(300, 100, 100, 1)) === 1, "dc.4 the browser's own count (1, 2, then 1 again): taken as it is, never once more");
const e = clickCounter();
check(e.press(at(0)) === 1 && e.press(at(100, 100, 100, 0, 2)) === 1, "dc.1 another button: not a double-click");
const f = clickCounter();
const one = {}, two = {};
check(f.press(at(0), one) === 1 && f.press(at(0), one) === 1, "dc.5 the same event passed again: still 1 (a click while writing a lettering is no double-click)");
check(f.press(at(150), two) === 2 && f.press(at(150), two) === 2, "dc.5 a real double-click passed again: still 2, not 3");
done("Il doppio clic sulla tela (B148)");
