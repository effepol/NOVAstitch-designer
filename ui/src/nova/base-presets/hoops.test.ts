// Module q: every hoop of the lists, value by value and in order, against the
// tables that were in the code before the base presets (rev 2362).
// tabelle-prima.json was written by that code (lib/hoops.ts, lib/machines.ts,
// hoops/capHoops.ts at b7f04959, the Bernina ovals in) and is not made again: a
// hoop changed on purpose is changed there too, by hand.

import { check, done } from "../core/testkit";
import { HOOPS } from "../../lib/hoops";
import { MACHINES } from "../../lib/machines";
import { setLanguage } from "../core/i18n";
import { CAP_HOOPS } from "../hoops/capHoops";
import before from "./tabelle-prima.json";

/** The first row that is not the same, or "" (the order of an object's keys does not count). */
function firstOther(now: readonly unknown[], was: readonly unknown[]): string {
  const text = (v: unknown) => JSON.stringify(v, (_k, x) => (x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));
  for (let i = 0; i < Math.max(now.length, was.length); i++) if (text(now[i]) !== text(was[i])) return `row ${i + 1}: ${text(now[i])} was ${text(was[i])}`;
  return "";
}

const list = firstOther(HOOPS, before.HOOPS);
check(before.HOOPS.length === 84 && !list, `HOOPS: ${before.HOOPS.length} hoops as in the table ${list}`);

for (const lang of ["it", "en"] as const) {
  setLanguage(lang);
  const was: Record<string, unknown[]> = before.MACHINES[lang];
  check(MACHINES.map((m) => m.id).join() === Object.keys(was).join(), `MACHINES: the same ${MACHINES.length} machines, in order (${lang})`);
  const count = Object.values(was).flat().length;
  check(count > 0 && MACHINES.flatMap((m) => m.frames).length === count, `${count} frames in all (${lang})`);
  for (const m of MACHINES) {
    const other = firstOther(m.frames, was[m.id] ?? []);
    check(!!was[m.id] && !other, `${m.id}: its ${m.frames.length} frames as in the table (${lang}) ${other}`);
  }
}

const caps = firstOther(CAP_HOOPS, before.CAP_HOOPS);
check(before.CAP_HOOPS.length === 3 && !caps, `CAP_HOOPS as in the table ${caps}`);

done("module q, the hoops against the old tables");
