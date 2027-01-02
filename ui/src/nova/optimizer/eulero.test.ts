// Rev 2197, defect 1 (module r): the Euler walks of strada A start from the other end too, when the start is free.
// Before, the choice was `sFix === null && k % 2 ? Eend : S` inside the even tries (k % 2 === 0): always S.
// - eu.1 the old choice never starts from E in 400 tries; the new one does, every other shuffled walk (k = 2, 6, …);
// - eu.2 with a fixed start, never from E (the route starts where it is asked).
import { check, done } from "../core/testkit";
import { eulerFromEnd } from "./stradaA";

const old = (k: number, free: boolean) => free && k % 2 === 1; // the old expression, read in the even tries
const even = Array.from({ length: 200 }, (_, i) => 2 * i);
const oldE = even.filter((k) => old(k, true)).length, newE = even.filter((k) => eulerFromEnd(k, true));
check(oldE === 0 && newE.length === 100 && newE.slice(0, 3).join() === "2,6,10" && !eulerFromEnd(0, true), `eu.1 Euler walks from E in 400 tries: before ${oldE}, now ${newE.length} (k = ${newE.slice(0, 3).join(", ")}, …)`);
check(even.every((k) => !eulerFromEnd(k, false)), "eu.2 fixed start: never from E");

done("eulero");
