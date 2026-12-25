// Module k (Font Creator), in module 0's branch for the thresholds of connections (Signor Poletti, 07/12,
// contract rev 1891): a connection nobody chose (between two objects, not a jump or join set by hand) is
// sewn through up to «sewThrough» (3 mm); up to «trimDistance» (10 mm) sewn when covered, trimmed when it
// would show; beyond it, trimmed. An object's own «Minimum jump» wins: trimmed beyond it, shown or not.
// NOVAstitch (module 0, B38 part A, contract rev 2438/2441): between two pieces of one letter not all in satin,
// with more than 0.5 mm of the way out of what is sewn later: a jump up to 3 mm, longer a trim. A letter all in
// satin but for the font's own travel runs under its columns keeps its passages (contract rev 2552).
// k.67 the lettering of the study GRAND / HOTEL / DE LA / MILAN in AGS Garamond, as the panel makes it
//      (capitals 7.57 mm, line spacing 0.8), with the font's S/E and with «nearest»: every connection
//      follows the rule; no jump without a trim beyond the sewing distance; the long connections from a
//      letter to the next line trimmed (the lettering carries no forced lock of the font, k.69); two satins
//      by hand, a forced lock on the first: 2 mm after it sewn, 30 mm trimmed once; a word in a font of
//      lines: its ways in the open jumped

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import type { DesignObject, StitchDocument } from "../../types";
import { DEFAULT_TEXT, generateText, type TextSpec } from "../../lib/text";
import { emptyDoc } from "../../store";
import { install } from "./install";
import { planOf, satin, wireAppEngine } from "./fontkit";
import { travelRuns } from "./lettering";

const g = globalThis as unknown as { fetch: (u: string) => Promise<Response> };
const f0 = g.fetch;
g.fetch = async (u: string) => (u.startsWith("/embroidery-fonts/") ? new Response(readFileSync(path.join(process.cwd(), "public", u))) : f0(u));

const threads = [{ id: "t1", name: "x", color: "#000000", brand: "", code: "" }];
const docOf = (objects: DesignObject[]): StitchDocument => ({ ...emptyDoc(), threads, objects }) as unknown as StitchDocument;
const dist = (a: number[], b: number[]) => Math.hypot(b[0] - a[0], b[1] - a[1]);
// near a threshold the rule measures from the last stitch, the link from the exit (≤ 0.2 mm apart, module 0)
const TOL = 0.3;
const LETTER_UNCOVERED = 0.5;

/** The longest stretch (mm) of the way a → b farther than 0.45 mm from every stitch sewn from record `from` on. */
function uncovered(plan: { coords: ArrayLike<number>; flags: ArrayLike<number> }, a: number[], b: number[], from: number): number {
  const segs: number[][] = [];
  const box = [Math.min(a[0], b[0]) - 0.5, Math.min(a[1], b[1]) - 0.5, Math.max(a[0], b[0]) + 0.5, Math.max(a[1], b[1]) + 0.5];
  for (let i = from + 1; i < plan.flags.length; i++) {
    if (plan.flags[i] & 31) continue; // a jump, trim, stop, colour change or end sews nothing
    const s = [plan.coords[2 * i - 2], plan.coords[2 * i - 1], plan.coords[2 * i], plan.coords[2 * i + 1]];
    if (Math.max(s[0], s[2]) >= box[0] && Math.min(s[0], s[2]) <= box[2] && Math.max(s[1], s[3]) >= box[1] && Math.min(s[1], s[3]) <= box[3]) segs.push(s);
  }
  const near = (x: number, y: number) =>
    segs.some(([x0, y0, x1, y1]) => {
      const [dx, dy] = [x1 - x0, y1 - y0];
      const l2 = dx * dx + dy * dy;
      const t = l2 < 1e-12 ? 0 : Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / l2));
      return Math.hypot(x0 + dx * t - x, y0 + dy * t - y) < 0.45;
    });
  const n = Math.max(1, Math.ceil(dist(a, b) / 0.02));
  let open = 0;
  let longest = 0;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    open = near(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t) ? 0 : open + dist(a, b) / n;
    longest = Math.max(longest, open);
  }
  return longest;
}

(async () => {
  install();
  await wireAppEngine();
  const base = docOf([]);
  const sewThrough = base.machine.sewThrough ?? 3;
  const trimDistance = base.machine.trimDistance;
  check(sewThrough === 3 && trimDistance === 10, `k.67 a new design: sewn through up to 3 mm, trimmed beyond 10 mm (${sewThrough}, ${trimDistance})`);

  for (const [name, ends, more] of [["font", "font", {}], ["near", "near", {}], ["lines", "font", { content: "Hamburg", font: "emb:digory_doodles_bean", size: 20 }]] as const) {
    const spec = { ...DEFAULT_TEXT, group: "g", content: "GRAND\nHOTEL\nDE LA\nMILAN", font: "emb:ags_garamond_latin_grec", size: 7.57, lineSpacing: 0.8, letterSpacing: 0, align: "center", anchor: [0, 0], thread: "t1", borderThread: "t1", nova: { ends }, ...more } as unknown as TextSpec;
    const objs = await generateText(spec);
    const plan = planOf(docOf(objs));
    const wrong: string[] = [];
    let checked = 0;
    let inLetter = 0;
    let travelled = 0;
    const mixed = new Set<number | undefined>();
    for (const letter of new Set(objs.map((o) => o.text?.letter))) {
      const own = objs.filter((o) => o.text?.letter === letter && !/-(ltr|rtl|rp)\d+$/.test(o.id));
      const lines = own.filter((o) => o.stitch.type !== "satin").length;
      const travel = travelRuns(own).length;
      travelled += travel;
      if (lines > travel) mixed.add(letter);
    }
    for (const k of plan.links ?? []) {
      if (k.manual || k.kind === "colorChange" || k.from === k.to) continue;
      const d = dist(k.start, k.end);
      const minJump = objs[k.from]?.minJump;
      let want: "sew" | "trim" | "jump" | null;
      const letter = objs[k.from]?.text?.letter;
      const sameLetter = letter !== undefined && letter === objs[k.to]?.text?.letter && mixed.has(letter);
      const open = sameLetter && minJump === undefined ? uncovered(plan, k.start, k.end, plan.objects.indexOf(k.to)) : 0;
      if (minJump !== undefined) want = Math.abs(d - minJump) <= TOL ? null : d > minJump ? "trim" : "sew";
      else if (sameLetter && Math.abs(open - LETTER_UNCOVERED) <= 0.1) want = null;
      else if (open > LETTER_UNCOVERED) {
        want = Math.abs(d - 3) <= TOL ? null : d <= 3 ? "jump" : "trim";
        inLetter++;
      } else if (Math.abs(d - sewThrough) <= TOL || Math.abs(d - trimDistance) <= TOL) want = null;
      else want = d <= sewThrough ? "sew" : d <= trimDistance ? (k.visible ? "trim" : "sew") : "trim";
      if (want === null) continue;
      checked++;
      if (k.kind !== want) wrong.push(`${objs[k.from].text?.glyph}→${objs[k.to].text?.glyph} ${d.toFixed(1)} mm ${k.kind}${k.visible ? " (shows)" : ""}, wanted ${want}`);
    }
    check(checked > 0 && !wrong.length, `k.67 «${name}»: ${checked} connections nobody chose, each sewn or trimmed by the rule${wrong.length ? ` — ${wrong.slice(0, 6).join("; ")}` : ""}`);
    if (name === "font") check(travelled > 0 && mixed.size === 0, `k.67 «font»: the font's travel runs (${travelled}) leave its letters all in satin`);
    if (name === "lines") check(mixed.size > 0 && inLetter > 0, `k.67 «lines»: ways in the open inside a letter, not sewn (${inLetter})`);
    const longJumps = (plan.links ?? []).filter((k) => !k.manual && k.kind === "jump" && dist(k.start, k.end) > sewThrough + TOL);
    check(!longJumps.length, `k.67 «${name}»: no jump without a trim beyond ${sewThrough} mm (${longJumps.map((k) => dist(k.start, k.end).toFixed(1)).join(", ")})`);
    if (name === "font") {
      // the lettering carries no forced lock of the font (k.69, rev 1988 point 6): the long connections from
      // a letter to the next line are trimmed by the rule alone
      const forced = (plan.links ?? []).filter((k) => objs[k.from]?.text?.letter !== objs[k.to]?.text?.letter && dist(k.start, k.end) > 10 + TOL);
      check(forced.length >= 3 && forced.every((k) => k.kind === "trim"), `k.67 from the end of a letter to the next line: the long connections trimmed (${forced.map((k) => `${dist(k.start, k.end).toFixed(1)} ${k.kind}`).join(", ")})`);
    }
  }

  // two satins by hand, a forced lock on the first
  const pair = (gap: number) => [{ ...satin("a", 0, 0, 0, 10, 1.6), thread: "t1", forceLock: true }, { ...satin("b", gap, 10, gap, 0, 1.6), thread: "t1" }] as DesignObject[];
  const near2 = planOf(docOf(pair(2)));
  check(near2.links?.[0]?.kind === "sew" && ![...near2.flags.slice(0, -2)].some((f) => f & 2), `k.67 2 mm after a forced lock: sewn through, no trim (${near2.links?.[0]?.kind})`);
  const far = planOf(docOf(pair(30)));
  const trims = [...far.flags].filter((f) => f & 2).length;
  check(far.links?.[0]?.kind === "trim" && trims === 2, `k.67 30 mm after a forced lock: one trim between them (and the last one) (${far.links?.[0]?.kind}, ${trims} trims)`);

  done("the thresholds of connections on the lettering of the study (k.67)");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
