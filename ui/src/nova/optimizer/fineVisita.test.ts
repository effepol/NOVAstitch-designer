// Rev 2326 point c (module r, with 0): the move into a visit of a column already sewn ends where the engine begins that
// visit. One definition, the engine's: wasm visitStarts (asIs, turned, canTurn, the last cover stitches, entryTurn) and
// satin_span_entered's rule (visitEntered). Before, the judge counted the rail farther from the move (the worse case).
// fv.1: the rule on its own (turns only when allowed, near the turned start, nearer it, the end not farther).
// fv.2: the judge asks the engine (visitStartsOf); an engine without visitStarts leaves the judge as before.
// fv.3: on the design Ottimizza makes (13-MIL piece, rado-13-pezzo.json), every visit after a move or a visit, joined,
//       begins where visitEntered says: the engine's first stitch, or the stitch before when the two are nearer than the
//       machine's shortest stitch (the engine leaves the shorter one out, assemble.rs min_stitch).
// fv.4: on the same design, every visit followed by a passage ends where visitStarts' `end` says for that exit and that
//       entry (the judge's move leaves from there): the engine's stitches after `end` are the connection, on the line to
//       the passage's first stitch.
import { check, done } from "../core/testkit";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { FLAG } from "../../types";
import { satin } from "../font-creator/fontkit";
import { StitchEngine, visitStarts } from "../../wasm/pkg/filum_wasm";
import { optimizeDesignAWith, planWith, visitStartsWith, type StradaAEngine } from "./stradaAEngine";
import { visitEntered, type VisitStarts } from "./stradaA";
import piece from "./rado-13-pezzo.json";

void satin; // fontkit loads the engine (as rado.test)
const d2 = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0] - b[0], a[1] - b[1]);

// fv.1
{
  const v: VisitStarts = { asIs: [0, 0], turned: [0, 4], canTurn: true, lastAsIs: [10, 0], lastTurned: [10, 4], entryTurn: 0.25 };
  check(visitEntered(v, [0, 3.5], null) === v.turned, "fv.1 near the turned start (0.5 < 0.25·4): turned");
  check(visitEntered(v, [0, 2.5], null) === v.asIs, "fv.1 1.5 from both is more than 0.25·4: as it is");
  check(visitEntered(v, [0, 0.5], null) === v.asIs, "fv.1 near the start as it is: as it is");
  check(visitEntered({ ...v, canTurn: false }, [0, 4], null) === v.asIs, "fv.1 cannot turn (underlay first, E-stitch, S/E): as it is");
  check(visitEntered(v, [0, 4], [10, -1]) === v.asIs, "fv.1 the turned end farther from where the thread goes: as it is");
  check(visitEntered(v, [0, 4], [10, 5]) === v.turned, "fv.1 the turned end nearer where the thread goes: turned");
}

const eng0 = new StitchEngine() as unknown as StradaAEngine;
const eng = Object.assign(new StitchEngine() as unknown as StradaAEngine, { visitStarts });
const doc = piece as unknown as StitchDocument;
const P = { rounds: 3, tries: 4 };

// fv.2
{
  let asked = 0;
  const vs = visitStartsWith(eng)!;
  check(visitStartsWith(eng0) === undefined, "fv.2 an engine without visitStarts: the judge as before");
  const counting = Object.assign(new StitchEngine() as unknown as StradaAEngine, { visitStarts: (dj: string, id: string) => (asked++, visitStarts(dj, id)) });
  optimizeDesignAWith(counting, doc, P);
  check(asked > 0, `fv.2 the judge asks the engine where visits begin (${asked} calls)`);
  check(vs(JSON.stringify(doc), "nessuno") === null, "fv.2 no such object: null");
}

// fv.3
{
  const out = optimizeDesignAWith(eng, doc, P).doc;
  const dj = JSON.stringify(out), pl = planWith(eng, out), MIN = out.machine.minStitch;
  const first = new Map<number, number>(), last = new Map<number, number>();
  for (let i = 0; i < pl.objects.length; i++) { if (pl.flags[i] & (FLAG.JUMP | FLAG.TRIM)) continue; const k = pl.objects[i]; if (!first.has(k)) first.set(k, i); last.set(k, i); }
  const at = (i: number): Vec2 => [pl.coords[2 * i], pl.coords[2 * i + 1]];
  let n = 0, wrong = 0;
  const why: string[] = [];
  out.objects.forEach((o: DesignObject, k) => {
    const sp = (o as { span?: { sparse?: boolean; underlay?: string } }).span;
    if (!sp || sp.sparse || sp.underlay !== "none" || k === 0 || !first.has(k) || !last.has(k - 1) || out.objects[k - 1].thread !== o.thread) return;
    for (let i = last.get(k - 1)! + 1; i <= first.get(k)!; i++) if (pl.flags[i] & FLAG.TRIM) return;
    const e = at(last.get(k - 1)!);
    let j = first.get(k)!;
    while (j + 1 < pl.objects.length && pl.objects[j + 1] === k && d2(at(j), e) < 1e-6) j++;
    const v = JSON.parse(visitStarts(dj, o.id)) as VisitStarts | null;
    if (!v) return;
    const nx = out.objects[k + 1], ex = nx && nx.thread === o.thread && first.has(k + 1) ? at(first.get(k + 1)!) : null;
    const r = visitEntered(v, e, ex);
    n++;
    if (d2(r, at(j)) > 0.05 && d2(r, e) >= MIN) (wrong++, why.push(`${o.id}: entry (${e.map((x) => x.toFixed(2))}), begins (${at(j).map((x) => x.toFixed(2))}), as it is (${v.asIs.map((x) => x.toFixed(2))}), turned (${v.turned.map((x) => x.toFixed(2))}) can ${v.canTurn}`));
  });
  check(n > 0, `fv.3 the piece has joined visits of columns already sewn (${n})`);
  check(wrong === 0, `fv.3 each begins where visitEntered says (${wrong} of ${n} elsewhere${why.length ? `: ${why.join("; ")}` : ""})`);
}

// fv.4
{
  const out = optimizeDesignAWith(eng, doc, P).doc;
  const dj = JSON.stringify(out), pl = planWith(eng, out);
  const idx = new Map<number, number[]>();
  for (let i = 0; i < pl.objects.length; i++) { if (pl.flags[i] & (FLAG.JUMP | FLAG.TRIM)) continue; const k = pl.objects[i]; if (!idx.has(k)) idx.set(k, []); idx.get(k)!.push(i); }
  const at = (i: number): Vec2 => [pl.coords[2 * i], pl.coords[2 * i + 1]];
  const onLine = (q: Vec2, a: Vec2, b: Vec2) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy); return L < 1e-9 ? d2(q, a) : Math.abs((q[0] - a[0]) * dy - (q[1] - a[1]) * dx) / L; };
  let n = 0;
  const why: string[] = [];
  out.objects.forEach((o: DesignObject, k) => {
    const sp = (o as { span?: { sparse?: boolean } }).span, nx = out.objects[k + 1];
    if (!sp || sp.sparse || !nx || nx.thread !== o.thread || !/-rp\d+$/.test(nx.id) || !idx.has(k) || !idx.has(k + 1) || !idx.has(k - 1)) return;
    const mine = idx.get(k)!, ex = at(idx.get(k + 1)![0]), en = at(idx.get(k - 1)!.at(-1)!);
    for (let i = mine.at(-1)! + 1; i <= idx.get(k + 1)![0]; i++) if (pl.flags[i] & FLAG.TRIM) return;
    const v = JSON.parse(visitStarts(dj, o.id, ex, en)) as VisitStarts | null;
    if (!v?.end) return;
    n++;
    // the last stitch at `end`: the zigzag can pass the same needle point before (#469 route, v17: end, one more cover
    // stitch, end again, then out)
    const j = mine.findLastIndex((i) => d2(at(i), v.end!) < 0.05);
    const rest = j < 0 ? null : mine.slice(j + 1).map(at);
    if (!rest || rest.some((q) => onLine(q, v.end!, ex) > 0.05)) why.push(`${o.id}: end (${v.end.map((x) => x.toFixed(2))})${j < 0 ? " not sewn" : ", stitches after it off the way out"}`);
  });
  check(n > 0, `fv.4 the piece has visits followed by a passage (${n})`);
  check(!why.length, `fv.4 each ends at visitStarts' end, then only the way out (${why.length} of ${n}${why.length ? `: ${why.join("; ")}` : ""})`);
}

done("r the move into a visit ends where the engine begins it (visitStarts, rev 2326 point c)");
