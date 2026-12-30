// Module m, B189.2 (the human decision-maker, 30/12): a «Dividi e dirigi» group's start and end marks sit on the needle's
// first and last point, also when they were set: an S or an E on the middle of a column's testata is sewn from its corner
// (B189.1), and the mark shows where the needle really is. With no plan yet, the set point.

import { check, done } from "../core/testkit";
import { planOf, useStore, emptyDoc } from "../../store";
import { FLAG, type PlanData, type Vec2 } from "../../types";
import { runCommand } from "../core/commands";
import { registerSatinToolCommands } from "../satin-tools/commands";
import { letterA, A_CUTS } from "../satin-tools/fixtures";
import { groupPins, selectedBranch } from "./groupEnds";
import { branches } from "./branch";
import { fullPlan } from "./dst";
import "../satin-tools/texts";

const s = () => useStore.getState();
registerSatinToolCommands();
const near = (a: Vec2 | undefined, b: Vec2) => !!a && Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-4;
s().setDoc({ ...emptyDoc(), threads: [{ id: "T1", name: "Rosso", color: "#cc0000", brand: "", code: "" }], objects: [letterA()] });
runCommand("m.split.apply", { id: "a", cuts: A_CUTS, directions: [], start: null, end: null });
s().select(branches(s().doc)[0].ids);
const plan = fullPlan(s().doc) as PlanData;
const sewn = [...plan.flags.keys()].filter((i) => !(plan.flags[i] & (FLAG.COMMANDS | FLAG.TIE)));
const at = (i: number): Vec2 => [plan.coords[2 * i], plan.coords[2 * i + 1]];
const first = at(sewn[0]), last = at(sewn[sewn.length - 1]);
// the group's S and E set 1 mm away from where the needle is (as on the middle of a testata, sewn from its corner)
const g = s().doc.nova!.splitGroups![0];
const S: Vec2 = [first[0] + 1, first[1]], E: Vec2 = [last[0] - 1, last[1]];
const doc = { ...s().doc, nova: { ...s().doc.nova!, splitGroups: [{ ...g, start: S, end: E }] } };
const b = selectedBranch(doc, s().selection)!;
const pins = (p: PlanData | null) => groupPins(doc, p, b);
const pin = (p: PlanData | null, k: "start" | "end") => pins(p).find((m) => m.kind === k);
check(near(pin(plan, "start")?.p, first) && near(pin(plan, "end")?.p, last), `S and E set: the marks on the needle's first and last point (${pin(plan, "start")?.p} ${pin(plan, "end")?.p}, the needle ${first} ${last})`);
check(pin(plan, "start")?.auto === false && pin(plan, "end")?.auto === false, "set, not automatic: a double click still puts them back");
check(near(pin(null, "start")?.p, S) && near(pin(null, "end")?.p, E), "no plan yet: the marks on the points set");
planOf.delete(doc);
done("I segni di inizio e fine di un gruppo sul primo e l'ultimo punto dell'ago (B189.2)");
