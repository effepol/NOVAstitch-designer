// Module k (Font Creator): a lettering module r's path optimizer orders (agreed with r, 07/12, contract rev 1888).
// k.65 r says which letterings are its own (registerLetteringOwner, from the spec and the design): for those, k.rami gives the letters as
//      the layout makes them (the font's order, no links of k, nothing between letters), with the choices
//      by hand still carried in the spec when the text changes, for r to read; every other lettering, and
//      every lettering once the hook is removed, sewn by k as before

import { check, done } from "../core/testkit";
import type { TextNova } from "../../lib/text";
import type { StitchDocument } from "../../types";
import { laidLettering } from "./letteringFixture";
import { isLetterLink, letteringPass, registerLetteringOwner } from "./lettering";

const nova = { ends: "near", link: "trim", manual: { "1": { char: "c", start: { piece: 0, t: 0.5 } } } } as unknown as TextNova;
const laid = laidLettering("ciao", "k.r", nova);
const mine = laidLettering("ciao", "k.other", nova);

const before = letteringPass(laid.spec, laid.objs);
check(before.objs.some(isLetterLink) && before.objs.some((o) => o.trimAfter), "k.65 no hook: k sews the lettering (links inside the letters, a trim between them)");

// r answers from the spec and the design the lettering goes into
const design = { objects: [], nova: { optimizations: [{ group: "k.r" }] } } as unknown as StitchDocument;
const remove = registerLetteringOwner((spec, doc) => !!(doc?.nova as { optimizations?: { group?: string }[] } | undefined)?.optimizations?.some((x) => x.group === spec.group));
check(letteringPass(laid.spec, laid.objs).objs.some(isLetterLink), "k.65 no design given (a new lettering, the font's preview): r's function says no, k sews");
const owned = letteringPass(laid.spec, laid.objs, undefined, design);
check(owned.objs.length === laid.objs.length && owned.objs.every((o, i) => o.id === laid.objs[i].id && JSON.stringify(o.paths) === JSON.stringify(laid.objs[i].paths) && !o.trimAfter && o.link === laid.objs[i].link), "k.65 r's lettering: the layout's objects, in the font's order, nothing added or changed");
check(owned.objs.every((o) => o.text?.nova === owned.spec.nova) && owned.spec.nova === laid.spec.nova, "k.65 the spec and its choices left as they were, one nova on every object");
const other = letteringPass(mine.spec, mine.objs, undefined, design);
check(other.objs.some(isLetterLink), "k.65 a lettering r does not order: sewn by k");

// the text changed: the choice by hand follows the c, for r to read
const again = laidLettering("Bciao", "k.r", nova);
const moved = letteringPass(again.spec, again.objs, owned.objs, design);
const manual = (moved.spec.nova as unknown as { manual?: Record<string, unknown> }).manual;
check(!!manual && Object.keys(manual).join() === "2" && !moved.objs.some(isLetterLink), `k.65 «Bciao»: the S by hand on the c carried to letter 2, the letters still left to r (${JSON.stringify(manual)})`);

remove();
check(letteringPass(laid.spec, laid.objs, undefined, design).objs.some(isLetterLink), "k.65 the hook removed: k sews the lettering again");

done("a lettering ordered by module r (k.65)");
