// Module r: the user's order constraints, nova.order { before?, after?, inColor? } (contract rev 1904).

import { check, done } from "../core/testkit";
import { broken, contradiction, edgesOf, repair } from "./vincoli";

type O = { id: string; name: string; thread: string; group?: string; text?: unknown; visitOf?: string; nova?: unknown };
const o = (id: string, extra: Partial<O> = {}): O => ({ id, name: `Nome ${id}`, thread: "t1", ...extra });
const ord = (order: unknown) => ({ nova: { order } });

// before / after, ids and groups
{
  const objs = [o("a", ord({ before: ["group:ciglia"] })), o("b", { group: "ciglia" }), o("c", { group: "ciglia" }), o("d", ord({ after: ["b"] }))];
  const e = edgesOf(objs).map((x) => `${x.a}<${x.b}`).sort();
  check(JSON.stringify(e) === JSON.stringify(["a<b", "a<c", "b<d"]), "before a group = before each of its objects; after = the other way round");
  check(broken(objs).length === 0, "the drawn order a b c d keeps them");
  check(broken(objs, [objs[1], objs[0], objs[2], objs[3]]).map((x) => `${x.a}<${x.b}`).join() === "a<b", "b before a breaks «a before b»");
  check(JSON.stringify(repair(objs, ["d", "b", "c", "a"])) === JSON.stringify(["a", "b", "d", "c"]), "repair: a, then b, then d (it was before c), then c");
  check(JSON.stringify(repair(objs, ["a", "c", "b", "d"])) === JSON.stringify(["a", "c", "b", "d"]), "repair: an order that keeps them stays as it is");
}

// inColor: first / last among the objects of its thread
{
  const objs = [o("x", ord({ inColor: "last" })), o("y"), o("z", { thread: "t2" }), o("w", ord({ inColor: "last" }))];
  const e = edgesOf(objs).map((x) => `${x.a}<${x.b}`).sort();
  check(JSON.stringify(e) === JSON.stringify(["y<w", "y<x"]), "«last»: after every other object of its thread; two «last» keep the user's order; other threads untouched");
  check(JSON.stringify(repair(objs, ["x", "y", "z", "w"])) === JSON.stringify(["y", "x", "z", "w"]), "«last» moved after y; x and w keep their order");
}

// contradictions: no optimization, a warning with the two names
{
  const two = [o("a", ord({ before: ["b"] })), o("b", ord({ before: ["a"] }))];
  const c = contradiction(two);
  check(!!c && c.message.includes("Nome a") && c.message.includes("Nome b"), "a before b and b before a: impossible, the warning names both");
  check(repair(two, ["a", "b"]) === null, "repair refuses a contradiction");
  const color = [o("a", ord({ inColor: "last", before: ["b"] })), o("b")];
  check(!!contradiction(color), "«last» in its colour but before another of the same thread: impossible");
  const fine = [o("a", ord({ inColor: "last", before: ["c"] })), o("b"), o("c", { thread: "t2" })];
  check(contradiction(fine) === null, "«last» and before an object of another thread: fine");
  check(contradiction([o("a", { group: "g", ...ord({ before: ["group:g"] }) })]) === null, "an object in the group it is before: no rule with itself");
}

// visits and passages count as their column
{
  const objs = [o("A", ord({ before: ["B"] })), o("B")];
  const seq = [o("A-v1", { visitOf: "A", ...ord({ before: ["B"] }) }), o("B-v2", { visitOf: "B" }), o("A-v3", { visitOf: "A", ...ord({ before: ["B"] }) })];
  check(broken(objs, seq).length === 1, "A sewn in two visits around B: «A before B» broken");
  check(broken(objs, [seq[0], seq[2], seq[1]]).length === 0, "both visits of A before B: kept");
}

// a lettering counts as a group: «group:<v>» takes the letters whose text.group is v
{
  const objs = [o("x", ord({ before: ["group:scritta1"] })), o("l1", { text: { group: "scritta1" } }), o("l2", { text: { group: "scritta1" } }), o("l3", { text: { group: "altra" } })];
  check(JSON.stringify(edgesOf(objs).map((x) => `${x.a}<${x.b}`).sort()) === JSON.stringify(["x<l1", "x<l2"]), "group:<v> takes the letters with text.group = v");
}

done("vincoli");
