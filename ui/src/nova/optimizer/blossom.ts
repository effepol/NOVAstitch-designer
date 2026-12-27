// Module r (optimizer): exact maximum-weight matching in a general graph (Edmonds' blossom method,
// primal-dual), and the minimum-weight perfect matching built on it. The optimizer pairs the odd
// nodes of a map with it, so that the extra roads walked twice (hidden runs) are as short as possible.
//
// TypeScript port of `max_weight_matching` and `min_weight_matching` from NetworkX 3.7,
// networkx/algorithms/matching.py, kept step for step (same order of nodes, neighbours and
// tie-breaks, so the same matching as the module b study, which used NetworkX 3.7). The algorithm is
// taken from "Efficient Algorithms for Finding Maximum Matching in Graphs" by Zvi Galil, ACM
// Computing Surveys, 1986; many terms in the comments are explained there.
//
// Copyright (c) 2004-2026, NetworkX Developers
// Aric Hagberg <hagberg@lanl.gov>
// Dan Schult <dschult@colgate.edu>
// Pieter Swart <swart@lanl.gov>
// All rights reserved.
//
// Redistribution and use in source and binary forms, with or without
// modification, are permitted provided that the following conditions are
// met:
//
//   * Redistributions of source code must retain the above copyright
//     notice, this list of conditions and the following disclaimer.
//
//   * Redistributions in binary form must reproduce the above
//     copyright notice, this list of conditions and the following
//     disclaimer in the documentation and/or other materials provided
//     with the distribution.
//
//   * Neither the name of the NetworkX Developers nor the names of its
//     contributors may be used to endorse or promote products derived
//     from this software without specific prior written permission.
//
// THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS
// "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT
// LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR
// A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT
// OWNER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL,
// SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT
// LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE,
// DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY
// THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
// (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
// OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
//
// Changes from the original (module r, 07/12/2026): TypeScript; nodes are the numbers 0…n-1 of a
// small graph that keeps NetworkX's insertion order; weights should be integers (the optimizer passes
// micrometres), so that, as in NetworkX, every computation is exact and the optimum is verified.
// 27/12/2026: the edges' keys are numbers (same steps, same answers).

import { append, maxOf, minOf } from "./lists";

/** An undirected simple graph that keeps the insertion order of nodes and neighbours, as NetworkX's Graph does. */
export class Graph {
  readonly nodes: number[] = [];
  private readonly adj = new Map<number, Map<number, number>>();

  addNode(v: number): void {
    if (!this.adj.has(v)) {
      this.adj.set(v, new Map());
      this.nodes.push(v);
    }
  }

  /** Adds the edge, or changes its weight if it is there (its place stays). */
  addEdge(u: number, v: number, w: number): void {
    this.addNode(u);
    this.addNode(v);
    this.adj.get(u)!.set(v, w);
    this.adj.get(v)!.set(u, w);
  }

  neighbors(v: number): number[] {
    return [...(this.adj.get(v)?.keys() ?? [])];
  }

  /** The neighbours with the weights, in the same order (to read only). */
  around(v: number): ReadonlyMap<number, number> {
    return this.adj.get(v) ?? new Map();
  }

  weight(u: number, v: number): number {
    const w = this.adj.get(u)?.get(v);
    if (w === undefined) throw new Error(`blossom: no edge ${u}-${v}`);
    return w;
  }

  /** Every edge once, as NetworkX lists G.edges: by node, then by neighbour, skipping edges already seen. */
  edges(): [number, number, number][] {
    const seen = new Set<number>();
    const out: [number, number, number][] = [];
    for (const u of this.nodes) {
      for (const [v, w] of this.adj.get(u)!) if (!seen.has(v)) out.push([u, v, w]);
      seen.add(u);
    }
    return out;
  }
}

class Blossom {
  /** Sub-blossoms, starting with the base and going round the blossom. */
  childs: BV[] = [];
  /** edges[i] = [v, w]: v in childs[i], w in childs[i + 1] (wrapping). */
  edges: [number, number][] = [];
  /** For a top-level S-blossom: least-slack edges to neighbouring S-blossoms, or null. */
  mybestedges: [number, number][] | null = null;

  *leaves(): Generator<number> {
    const stack: BV[] = [...this.childs];
    while (stack.length) {
      const t = stack.pop()!;
      if (t instanceof Blossom) append(stack, t.childs);
      else yield t;
    }
  }
}

type BV = number | Blossom;
type Edge = [number, number];

const at = <T>(a: T[], i: number): T => a[i < 0 ? a.length + i : i];

/**
 * A maximum-weight matching of `G`: `mate.get(v)` is v's partner. With `maxCardinality`, the
 * maximum-weight matching among the matchings with the most edges. Same result as NetworkX 3.7's
 * `max_weight_matching` on the same graph.
 */
export function maxWeightMatching(G: Graph, maxCardinality = false): Map<number, number> {
  const gnodes = [...G.nodes];
  const mate = new Map<number, number>();
  if (!gnodes.length) return mate;

  let maxweight = 0;
  let allinteger = true;
  for (const [i, j, wt] of G.edges()) {
    if (i !== j && wt > maxweight) maxweight = wt;
    allinteger = allinteger && Number.isInteger(wt);
  }

  // label: 1 = S, 2 = T, 5 = S with a breadcrumb; absent or null = free
  const label = new Map<BV, number | null>();
  const labeledge = new Map<BV, Edge | null>();
  const inblossom = new Map<number, BV>(gnodes.map((v) => [v, v]));
  const blossomparent = new Map<BV, Blossom | null>(gnodes.map((v) => [v, null]));
  const blossombase = new Map<BV, number>(gnodes.map((v) => [v, v]));
  const bestedge = new Map<BV, Edge | null>();
  const dualvar = new Map<number, number>(gnodes.map((v) => [v, maxweight]));
  const blossomdual = new Map<Blossom, number>();
  // speed (board B176): an edge's key is a number (the nodes are whole numbers from 0), not a text built at every question
  const span = 1 + maxOf(gnodes), allowedge = new Set<number>();
  const queue: number[] = [];

  const allow = (v: number, w: number) => {
    allowedge.add(v * span + w);
    allowedge.add(w * span + v);
  };
  const allowed = (v: number, w: number) => allowedge.has(v * span + w);
  const lab = (b: BV): number | null => label.get(b) ?? null;
  const best = (b: BV): Edge | null => bestedge.get(b) ?? null;

  // twice the slack of edge (v, w) (does not work inside blossoms)
  const slack = (v: number, w: number) => dualvar.get(v)! + dualvar.get(w)! - 2 * G.weight(v, w);

  const assignLabel = (w: number, t: number, v: number | null): void => {
    const b = inblossom.get(w)!;
    if (lab(w) !== null || lab(b) !== null) throw new Error("blossom: assignLabel on a labelled vertex");
    label.set(w, t);
    label.set(b, t);
    const e: Edge | null = v !== null ? [v, w] : null;
    labeledge.set(w, e);
    labeledge.set(b, e);
    bestedge.set(w, null);
    bestedge.set(b, null);
    if (t === 1) {
      if (b instanceof Blossom) append(queue, b.leaves());
      else queue.push(b);
    } else if (t === 2) {
      const base = blossombase.get(b)!;
      assignLabel(mate.get(base)!, 1, base);
    }
  };

  // trace back from v and w: the base of a new blossom, or null if an augmenting path was found
  const scanBlossom = (v0: number, w0: number): number | null => {
    const path: BV[] = [];
    let base: number | null = null;
    let v: number | null = v0;
    let w: number | null = w0;
    while (v !== null) {
      let b: BV = inblossom.get(v)!;
      if (lab(b)! & 4) {
        base = blossombase.get(b)!;
        break;
      }
      path.push(b);
      label.set(b, 5);
      const le: Edge | null = labeledge.get(b) ?? null;
      if (le === null) {
        v = null;
      } else {
        const t: number = le[0];
        b = inblossom.get(t)!;
        v = labeledge.get(b)![0];
      }
      if (w !== null) [v, w] = [w, v];
    }
    for (const b of path) label.set(b, 1);
    return base;
  };

  const addBlossom = (base: number, v: number, w: number): void => {
    const bb = inblossom.get(base)!;
    let bv = inblossom.get(v)!;
    let bw = inblossom.get(w)!;
    const b = new Blossom();
    blossombase.set(b, base);
    blossomparent.set(b, null);
    blossomparent.set(bb, b);
    const path: BV[] = [];
    const edgs: Edge[] = [[v, w]];
    b.childs = path;
    b.edges = edgs;
    while (bv !== bb) {
      blossomparent.set(bv, b);
      path.push(bv);
      edgs.push(labeledge.get(bv)!);
      v = labeledge.get(bv)![0];
      bv = inblossom.get(v)!;
    }
    path.push(bb);
    path.reverse();
    edgs.reverse();
    while (bw !== bb) {
      blossomparent.set(bw, b);
      path.push(bw);
      const le = labeledge.get(bw)!;
      edgs.push([le[1], le[0]]);
      w = le[0];
      bw = inblossom.get(w)!;
    }
    label.set(b, 1);
    labeledge.set(b, labeledge.get(bb) ?? null);
    blossomdual.set(b, 0);
    for (const x of b.leaves()) {
      if (lab(inblossom.get(x)!) === 2) queue.push(x);
      inblossom.set(x, b);
    }
    // b.mybestedges
    const bestedgeto = new Map<BV, Edge>();
    for (const sub of path) {
      let nblist: Edge[];
      if (sub instanceof Blossom) {
        if (sub.mybestedges !== null) {
          nblist = sub.mybestedges;
          sub.mybestedges = null;
        } else {
          nblist = [];
          for (const x of sub.leaves()) for (const y of G.neighbors(x)) if (x !== y) nblist.push([x, y]);
        }
      } else {
        nblist = G.neighbors(sub)
          .filter((y) => sub !== y)
          .map((y): Edge => [sub, y]);
      }
      for (const k of nblist) {
        let [i, j] = k;
        if (inblossom.get(j) === b) [i, j] = [j, i];
        const bj = inblossom.get(j)!;
        const cur = bestedgeto.get(bj);
        if (bj !== b && lab(bj) === 1 && (cur === undefined || slack(i, j) < slack(cur[0], cur[1]))) bestedgeto.set(bj, k);
      }
      bestedge.set(sub, null);
    }
    b.mybestedges = [...bestedgeto.values()];
    let mybestedge: Edge | null = null;
    let mybestslack = 0;
    bestedge.set(b, null);
    for (const k of b.mybestedges) {
      const kslack = slack(k[0], k[1]);
      if (mybestedge === null || kslack < mybestslack) {
        mybestedge = k;
        mybestslack = kslack;
      }
    }
    bestedge.set(b, mybestedge);
  };

  const expandBlossom = (b0: Blossom, endstage: boolean): void => {
    function* recurse(b: Blossom): Generator<Blossom> {
      for (const s of b.childs) {
        blossomparent.set(s, null);
        if (s instanceof Blossom) {
          if (endstage && blossomdual.get(s) === 0) yield s;
          else for (const v of s.leaves()) inblossom.set(v, s);
        } else inblossom.set(s, s);
      }
      if (!endstage && lab(b) === 2) {
        const entrychild = inblossom.get(labeledge.get(b)![1])!;
        let j = b.childs.indexOf(entrychild);
        let jstep: number;
        if (j & 1) {
          j -= b.childs.length;
          jstep = 1;
        } else jstep = -1;
        let [v, w] = labeledge.get(b)!;
        while (j !== 0) {
          let p: number, q: number;
          if (jstep === 1) [p, q] = at(b.edges, j);
          else [q, p] = at(b.edges, j - 1);
          label.set(w, null);
          label.set(q, null);
          assignLabel(w, 2, v);
          allow(p, q);
          j += jstep;
          if (jstep === 1) [v, w] = at(b.edges, j);
          else [w, v] = at(b.edges, j - 1);
          allow(v, w);
          j += jstep;
        }
        const bw = at(b.childs, j);
        label.set(w, 2);
        label.set(bw, 2);
        labeledge.set(w, [v, w]);
        labeledge.set(bw, [v, w]);
        bestedge.set(bw, null);
        j += jstep;
        while (at(b.childs, j) !== entrychild) {
          const bv = at(b.childs, j);
          if (lab(bv) === 1) {
            j += jstep;
            continue;
          }
          let x: number | null = null;
          if (bv instanceof Blossom) {
            for (const y of bv.leaves()) {
              x = y;
              if (lab(y)) break;
            }
          } else x = bv;
          if (x !== null && lab(x)) {
            label.set(x, null);
            label.set(mate.get(blossombase.get(bv)!)!, null);
            assignLabel(x, 2, labeledge.get(x)![0]);
          }
          j += jstep;
        }
      }
      label.delete(b);
      labeledge.delete(b);
      bestedge.delete(b);
      blossomparent.delete(b);
      blossombase.delete(b);
      blossomdual.delete(b);
    }
    const stack = [recurse(b0)];
    while (stack.length) {
      const r = stack[stack.length - 1].next();
      if (r.done) stack.pop();
      else stack.push(recurse(r.value));
    }
  };

  const augmentBlossom = (b0: Blossom, v0: number): void => {
    function* recurse(b: Blossom, v: number): Generator<[Blossom, number]> {
      let t: BV = v;
      while (blossomparent.get(t) !== b) t = blossomparent.get(t)!;
      if (t instanceof Blossom) yield [t, v];
      const i = b.childs.indexOf(t);
      let j = i;
      let jstep: number;
      if (i & 1) {
        j -= b.childs.length;
        jstep = 1;
      } else jstep = -1;
      while (j !== 0) {
        j += jstep;
        t = at(b.childs, j);
        let w: number, x: number;
        if (jstep === 1) [w, x] = at(b.edges, j);
        else [x, w] = at(b.edges, j - 1);
        if (t instanceof Blossom) yield [t, w];
        j += jstep;
        t = at(b.childs, j);
        if (t instanceof Blossom) yield [t, x];
        mate.set(w, x);
        mate.set(x, w);
      }
      b.childs = [...b.childs.slice(i), ...b.childs.slice(0, i)];
      b.edges = [...b.edges.slice(i), ...b.edges.slice(0, i)];
      blossombase.set(b, blossombase.get(b.childs[0])!);
    }
    const stack = [recurse(b0, v0)];
    while (stack.length) {
      const r = stack[stack.length - 1].next();
      if (r.done) stack.pop();
      else stack.push(recurse(r.value[0], r.value[1]));
    }
  };

  const augmentMatching = (v: number, w: number): void => {
    for (let [s, j] of [
      [v, w],
      [w, v],
    ]) {
      for (;;) {
        const bs = inblossom.get(s)!;
        if (bs instanceof Blossom) augmentBlossom(bs, s);
        mate.set(s, j);
        const le = labeledge.get(bs) ?? null;
        if (le === null) break;
        const t = le[0];
        const bt = inblossom.get(t)!;
        [s, j] = labeledge.get(bt)!;
        if (bt instanceof Blossom) augmentBlossom(bt, j);
        mate.set(j, s);
      }
    }
  };

  const verifyOptimum = (): void => {
    const duals = [...dualvar.values()];
    const vdualoffset = maxCardinality ? Math.max(0, -minOf(duals)) : 0;
    const fail = (m: string) => {
      throw new Error(`blossom: optimum not verified (${m})`);
    };
    if (minOf(duals) + vdualoffset < 0) fail("vertex dual");
    if (blossomdual.size && minOf(blossomdual.values()) < 0) fail("blossom dual");
    for (const [i, j, wt] of G.edges()) {
      if (i === j) continue;
      let s = dualvar.get(i)! + dualvar.get(j)! - 2 * wt;
      const ib: BV[] = [i];
      const jb: BV[] = [j];
      while (blossomparent.get(ib[ib.length - 1])) ib.push(blossomparent.get(ib[ib.length - 1])!);
      while (blossomparent.get(jb[jb.length - 1])) jb.push(blossomparent.get(jb[jb.length - 1])!);
      ib.reverse();
      jb.reverse();
      for (let k = 0; k < Math.min(ib.length, jb.length); k++) {
        if (ib[k] !== jb[k]) break;
        s += 2 * blossomdual.get(ib[k] as Blossom)!;
      }
      if (s < 0) fail("edge slack");
      if (mate.get(i) === j || mate.get(j) === i) {
        if (mate.get(i) !== j || mate.get(j) !== i) fail("mates");
        if (s !== 0) fail("matched edge slack");
      }
    }
    for (const v of gnodes) if (!mate.has(v) && dualvar.get(v)! + vdualoffset !== 0) fail("single vertex dual");
    for (const [b, z] of blossomdual) {
      if (z > 0) {
        if (b.edges.length % 2 !== 1) fail("blossom size");
        for (let k = 1; k < b.edges.length; k += 2) {
          const [i, j] = b.edges[k];
          if (mate.get(i) !== j || mate.get(j) !== i) fail("blossom edges");
        }
      }
    }
  };

  // main loop: one stage per augmentation
  for (;;) {
    label.clear();
    labeledge.clear();
    bestedge.clear();
    for (const b of blossomdual.keys()) b.mybestedges = null;
    allowedge.clear();
    queue.length = 0;
    for (const v of gnodes) if (!mate.has(v) && lab(inblossom.get(v)!) === null) assignLabel(v, 1, null);

    let augmented = false;
    for (;;) {
      while (queue.length && !augmented) {
        const v = queue.pop()!;
        for (const [w, wt] of G.around(v)) {
          if (w === v) continue;
          const bv = inblossom.get(v)!;
          const bw = inblossom.get(w)!;
          if (bv === bw) continue;
          let kslack = 0;
          let open = allowed(v, w);
          if (!open) {
            kslack = dualvar.get(v)! + dualvar.get(w)! - 2 * wt;
            if (kslack <= 0) allow(v, w), (open = true);
          }
          if (open) {
            if (lab(bw) === null) assignLabel(w, 2, v);
            else if (lab(bw) === 1) {
              const base = scanBlossom(v, w);
              if (base !== null) addBlossom(base, v, w);
              else {
                augmentMatching(v, w);
                augmented = true;
                break;
              }
            } else if (lab(w) === null) {
              label.set(w, 2);
              labeledge.set(w, [v, w]);
            }
          } else if (lab(bw) === 1) {
            const be = best(bv);
            if (be === null || kslack < slack(be[0], be[1])) bestedge.set(bv, [v, w]);
          } else if (lab(w) === null) {
            const be = best(w);
            if (be === null || kslack < slack(be[0], be[1])) bestedge.set(w, [v, w]);
          }
        }
      }
      if (augmented) break;

      let deltatype = -1;
      let delta = 0;
      let deltaedge: Edge | null = null;
      let deltablossom: Blossom | null = null;
      if (!maxCardinality) {
        deltatype = 1;
        delta = minOf(dualvar.values());
      }
      for (const v of G.nodes) {
        const be = best(v);
        if (lab(inblossom.get(v)!) === null && be !== null) {
          const d = slack(be[0], be[1]);
          if (deltatype === -1 || d < delta) {
            delta = d;
            deltatype = 2;
            deltaedge = be;
          }
        }
      }
      for (const [b, parent] of blossomparent) {
        const be = best(b);
        if (parent === null && lab(b) === 1 && be !== null) {
          const kslack = slack(be[0], be[1]);
          const d = allinteger ? Math.floor(kslack / 2) : kslack / 2;
          if (deltatype === -1 || d < delta) {
            delta = d;
            deltatype = 3;
            deltaedge = be;
          }
        }
      }
      for (const [b, z] of blossomdual) {
        if (blossomparent.get(b) === null && lab(b) === 2 && (deltatype === -1 || z < delta)) {
          delta = z;
          deltatype = 4;
          deltablossom = b;
        }
      }
      if (deltatype === -1) {
        deltatype = 1;
        delta = Math.max(0, minOf(dualvar.values()));
      }
      for (const v of gnodes) {
        const l = lab(inblossom.get(v)!);
        if (l === 1) dualvar.set(v, dualvar.get(v)! - delta);
        else if (l === 2) dualvar.set(v, dualvar.get(v)! + delta);
      }
      for (const [b, z] of blossomdual) {
        if (blossomparent.get(b) === null) {
          if (lab(b) === 1) blossomdual.set(b, z + delta);
          else if (lab(b) === 2) blossomdual.set(b, z - delta);
        }
      }
      if (deltatype === 1) break;
      else if (deltatype === 2 || deltatype === 3) {
        const [v, w] = deltaedge!;
        allow(v, w);
        queue.push(v);
      } else if (deltatype === 4) expandBlossom(deltablossom!, false);
    }
    if (!augmented) break;
    for (const b of [...blossomdual.keys()]) {
      if (!blossomdual.has(b)) continue;
      if (blossomparent.get(b) === null && lab(b) === 1 && blossomdual.get(b) === 0) expandBlossom(b, true);
    }
  }
  if (allinteger) verifyOptimum();
  return mate;
}

/** The matching as pairs, each once, in the order NetworkX's matching_dict_to_set meets them. */
export function matchingPairs(mate: Map<number, number>): [number, number][] {
  const out: [number, number][] = [];
  const seen = new Set<string>();
  for (const [u, v] of mate) {
    if (seen.has(`${v},${u}`) || seen.has(`${u},${v}`)) continue;
    seen.add(`${u},${v}`);
    out.push([u, v]);
  }
  return out;
}

/**
 * A minimum-weight matching among the maximum-cardinality ones (NetworkX 3.7 `min_weight_matching`):
 * the weights become (1 + the largest weight) − weight, then the maximum-weight matching with the
 * most edges. On a complete graph with an even number of nodes: the minimum-weight perfect matching.
 */
export function minWeightMatching(G: Graph): [number, number][] {
  const edges = G.edges();
  if (!edges.length) return matchingPairs(maxWeightMatching(G, true));
  const maxW = 1 + maxOf(edges.map((e) => e[2]));
  const inv = new Graph();
  for (const [u, v, w] of edges) inv.addEdge(u, v, maxW - w);
  return matchingPairs(maxWeightMatching(inv, true));
}
