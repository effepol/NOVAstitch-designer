// Module r (optimizer): the user's order constraints, an object's nova.order (contract rev 1904; form approved by
// the Architect, standard designer/de-ottimizza 409bf1e, format by module a in #338):
//   nova.order { before?: string[]; after?: string[]; inColor?: "first" | "last" }
// An entry is an object's id or «group:<value>» (the objects whose group, or whose lettering's text.group, is that value). «before»: this object is
// sewn before those; «after»: after them. «inColor»: first or last among the objects of its thread; several asking
// the same keep the user's order among themselves. The optimizer always respects them; a constraint that cannot
// be met (two that contradict each other) means no optimization and a warning in Italian naming the two objects.
//
// Visits and passages are copies of the object they come from (`visitOf` names the column): they carry its
// nova.order, and a visit counts as its column. An object sewn in several visits is before another when all its
// visits are before all of the other's.

import type { DesignObject } from "../../types";

export interface OrderRule {
  before?: string[];
  after?: string[];
  inColor?: "first" | "last";
}

type Obj = Pick<DesignObject, "id" | "name" | "thread"> & { group?: string; text?: unknown; nova?: unknown; visitOf?: string };

/** In «group:<v>»: the object's group, or its lettering's text.group (a, 08/12: a lettering counts as a group). */
const inGroup = (o: Obj, v: string) => o.group === v || (o.text as { group?: unknown } | undefined)?.group === v;

/** The object's nova.order, or undefined. */
export function ruleOf(o: Obj): OrderRule | undefined {
  const r = (o.nova as { order?: OrderRule } | undefined)?.order;
  return r && typeof r === "object" ? r : undefined;
}

/** The unit an object counts as: the column of a visit, else itself. */
export const unitOf = (o: Obj): string => o.visitOf ?? o.id;

/** «a before b», between units (ids); `why` names the rule: the object that has it. */
export interface Edge {
  a: string;
  b: string;
  why: string;
}

/** Every «before» the rules ask, between units, with the inColor rules as «before» too. Self-edges left out. */
export function edgesOf(objects: Obj[]): Edge[] {
  const units = new Map<string, Obj>();
  for (const o of objects) if (!units.has(unitOf(o))) units.set(unitOf(o), o);
  const members = (entry: string): string[] =>
    entry.startsWith("group:")
      ? [...units.values()].filter((o) => inGroup(o, entry.slice(6))).map(unitOf)
      : units.has(entry)
        ? [entry]
        : [];
  const out: Edge[] = [];
  const seen = new Set<string>();
  const push = (a: string, b: string, why: string) => {
    const k = `${a}\u0000${b}`;
    if (a === b || seen.has(k)) return;
    seen.add(k);
    out.push({ a, b, why });
  };
  for (const [u, o] of units) {
    const r = ruleOf(o);
    if (!r) continue;
    for (const e of r.before ?? []) for (const m of members(e)) push(u, m, u);
    for (const e of r.after ?? []) for (const m of members(e)) push(m, u, u);
    if (r.inColor)
      for (const [v, p] of units) {
        if (v === u || p.thread !== o.thread || ruleOf(p)?.inColor === r.inColor) continue;
        if (r.inColor === "first") push(u, v, u);
        else push(v, u, u);
      }
  }
  return out;
}

export interface Contradiction {
  /** The two objects (ids) whose rules cannot both hold. */
  a: string;
  b: string;
  /** Their names. */
  nameA: string;
  nameB: string;
  /** The warning, in Italian, with the two names. */
  message: string;
}

/** Two rules that contradict each other (a cycle of «before»), or null. */
export function contradiction(objects: Obj[]): Contradiction | null {
  const edges = edgesOf(objects);
  const next = new Map<string, Edge[]>();
  for (const e of edges) next.set(e.a, [...(next.get(e.a) ?? []), e]);
  const state = new Map<string, 1 | 2>();
  const path: Edge[] = [];
  let found: Edge[] | null = null;
  const visit = (u: string) => {
    state.set(u, 1);
    for (const e of next.get(u) ?? []) {
      if (found) return;
      if (state.get(e.b) === 1) {
        const from = path.findIndex((x) => x.a === e.b);
        found = [...path.slice(from < 0 ? path.length : from), e];
        return;
      }
      if (!state.has(e.b)) {
        path.push(e);
        visit(e.b);
        path.pop();
      }
    }
    state.set(u, 2);
  };
  for (const u of new Set(edges.map((e) => e.a))) if (!found && !state.has(u)) visit(u);
  if (!found) return null;
  const cycle: Edge[] = found;
  // the two objects: the two ends of the cycle's first rule (for two rules, the two objects that have them)
  const first = cycle[0];
  const a = first.a;
  const b = first.b;
  const name = (id: string) => {
    const o = objects.find((x) => unitOf(x) === id);
    return o?.name || id;
  };
  return {
    a,
    b,
    nameA: name(a),
    nameB: name(b),
    message: `Ordine impossibile: «${name(a)}» deve essere cucito prima di «${name(b)}», ma un altro vincolo lo vuole dopo. Il disegno non è stato ottimizzato.`,
  };
}

/** The objects in an order that keeps every rule, changed as little as they need (`repair`); the same list when none is
 *  broken. Hidden objects are not sewn: they count for no rule and stay after the object they were after. */
export function inOrder<T extends Obj & { visible?: boolean }>(objects: T[]): T[] {
  const sewn = objects.filter((o) => o.visible !== false);
  if (!broken(sewn).length) return objects;
  const order = repair(sewn, [...new Set(sewn.map(unitOf))]);
  if (!order) return objects;
  const at = new Map<string, T[]>(order.map((u) => [u, []]));
  const head: T[] = [];
  let last = head;
  for (const o of objects) {
    if (o.visible !== false) last = at.get(unitOf(o))!;
    last.push(o);
  }
  return [...head, ...order.flatMap((u) => at.get(u)!)];
}

/** The rules a sewing order breaks: «a before b» with some of b's stitches before the end of a. */
export function broken(objects: Obj[], sequence: Obj[] = objects): Edge[] {
  const first = new Map<string, number>();
  const last = new Map<string, number>();
  sequence.forEach((o, i) => {
    const u = unitOf(o);
    if (!first.has(u)) first.set(u, i);
    last.set(u, i);
  });
  return edgesOf(objects).filter((e) => {
    const la = last.get(e.a);
    const fb = first.get(e.b);
    return la !== undefined && fb !== undefined && la > fb;
  });
}

/**
 * The proposed order of units, changed as little as the rules need: a stable topological sort (of the units
 * free to go next, the one first in the proposal). Null when the rules contradict each other.
 */
export function repair(objects: Obj[], proposal: string[]): string[] | null {
  if (contradiction(objects)) return null;
  const edges = edgesOf(objects).filter((e) => proposal.includes(e.a) && proposal.includes(e.b));
  const need = new Map<string, number>(proposal.map((u) => [u, 0]));
  for (const e of edges) need.set(e.b, (need.get(e.b) ?? 0) + 1);
  const out: string[] = [];
  const left = [...proposal];
  while (left.length) {
    const i = left.findIndex((u) => need.get(u) === 0);
    const [u] = left.splice(i, 1);
    out.push(u);
    for (const e of edges) if (e.a === u) need.set(e.b, need.get(e.b)! - 1);
  }
  return out;
}
