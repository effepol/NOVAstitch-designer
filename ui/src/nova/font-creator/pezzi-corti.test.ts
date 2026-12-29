// B41–B42, B46 (decision rev 2418–2422), module 0 in module k's rtl.ts: a letter of satin columns whose S lies
// 0.02–0.06 mm from its first column's corner (02, «GRAND HOTEL», 26 objects «– link 1» and last links):
//   pc.1 the letter's first link shorter than 0.3 mm is left out: the letter starts with its column;
//   pc.2 a first link of 0.3 mm or more stays; the last link stays however short (it takes the needle to E);
//   pc.3 the Issues panel (module 0's check «0.short»): an object smaller than the design's machine.minStitch,
//        its name and where; a hidden one, a «no stitches» one, or one as long as the minimum stitch: nothing;
//        its size as sewn (module m's review): a centre-line satin 0.2 mm long and 2 mm wide is no short piece;
//        a letter's last link is no short piece, its first one is.
//   pc.4 (module q, human decision-maker, rev 1978, 2798, 2923) an «è» its font begins from the accent: the thread to the accent
//        and back leaves the body at its nearest edge, not over the arc from the crossbar.

import { check, done } from "../core/testkit";
import { setLanguage, t } from "../core/i18n";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { emptyDoc } from "../../store";
import { defaultStitch } from "../../lib/geometry";
import { satin } from "./fontkit";
import { sewGlyph } from "./rtl";
import { shortPieceIssues } from "../core/shortPieces";

setLanguage("it");
const length = (o: DesignObject) => {
  const p = o.paths[0].nodes.map((n) => n.p);
  return p.slice(1).reduce((l, q, i) => l + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]), 0);
};
// an L: a column up x = 0 from y = 0 to 10, then one along y = 10 to x = 8; 1 mm wide
const glyph = () => [satin("a", 0, 0, 0, 10, 1), satin("b", 0, 10, 8, 10, 1)];

// ---- pc.1
for (const d of [0.02, 0.06]) {
  const out = sewGlyph(glyph(), [d, 0], [8.02, 10], "ltr");
  check(out[0]?.id === "a" && out[0].stitch.type === "satin", `pc.1 S ${d} mm from the corner: the letter starts with its column (${out[0]?.id} ${out[0] ? length(out[0]).toFixed(3) : ""})`);
}

// ---- pc.2
{
  const out = sewGlyph(glyph(), [0, -0.8], [8.8, 10], "ltr");
  check(out[0] && /-ltr1$/.test(out[0].id) && length(out[0]) >= 0.3 - 1e-9, `pc.2 S 0.8 mm before the corner: the first link stays (${out[0]?.id})`);
  const short = sewGlyph(glyph(), [0.02, 0], [8.02, 10], "ltr");
  const last = short[short.length - 1];
  check(/-ltr\d+$/.test(last.id) && length(last) < 0.3 && last.link === undefined, `pc.2 E 0.02 mm from the end: the last link stays (${last.id} ${length(last).toFixed(3)})`);
}

// ---- pc.3
const obj = (id: string, pts: Vec2[], extra: Partial<DesignObject> = {}): DesignObject =>
  ({ id, name: id, thread: "t1", visible: true, locked: false, paths: [{ closed: false, nodes: pts.map((p) => ({ p })) }], stitch: { type: "running", length: 2.5 }, ...extra }) as unknown as DesignObject;
const doc = (minStitch: number, objects: DesignObject[]): StitchDocument => ({ ...emptyDoc(), machine: { ...emptyDoc().machine, minStitch }, objects });
const issues = shortPieceIssues(
  doc(0.3, [
    obj("tiny", [[8.27, 11.12], [8.26, 11.15]]),
    obj("zero", [[1, 1], [1, 1]]),
    obj("long", [[0, 0], [0.3, 0]]),
    obj("hidden", [[0, 0], [0.01, 0]], { visible: false }),
    obj("guide", [[0, 0], [0.01, 0]], { stitch: { type: "none" } as DesignObject["stitch"] }),
  ]),
);
check(issues.map((i) => i.objId).join() === "tiny,zero", `pc.3 the short pieces, and only them (${issues.map((i) => i.objId).join()})`);
check(issues[0]?.title === t("core.short.title") && issues[0].detail.includes("«tiny»") && issues[0].detail.includes("0,03 mm") && issues[0].detail.includes("0,30 mm"), `pc.3 name, length and minimum stitch (${issues[0]?.detail})`);
check(issues[0]?.level === "warning" && Math.abs(issues[0].at[0] - 8.265) < 1e-6, "pc.3 a warning, where the piece is");
check(shortPieceIssues(doc(0.01, [obj("tiny", [[8.27, 11.12], [8.26, 11.15]])])).length === 0, "pc.3 the design's minimum stitch: under it, nothing");
{
  const dot = { ...obj("dot", [[5, 5], [5.2, 5]]), stitch: { ...(defaultStitch("satin") as object), width: 2 } } as unknown as DesignObject;
  check(shortPieceIssues(doc(0.3, [dot])).length === 0, "pc.3 a centre-line satin dot 2 mm wide: no short piece");
}
{
  const letter = sewGlyph(glyph(), [0.02, 0], [8.02, 10], "ltr");
  check(shortPieceIssues(doc(0.3, letter)).length === 0, "pc.3 a letter's last link: no short piece");
  const first = { ...letter[letter.length - 1], id: "x-ltr1", link: "join" } as DesignObject;
  check(shortPieceIssues(doc(0.3, [first, ...letter.slice(0, -1)])).map((i) => i.objId).join() === "x-ltr1", "pc.3 a letter's first link (joined to its column): a short piece");
}

// ---- pc.4
{
  const up = satin("accent", 3, -5, 6, -2, 1.2), bar = satin("bar", 0.5, 5, 9.5, 5, 1.6), arc = satin("arc", 0, 0, 1, 0, 2);
  // the arc: from the bar's right end over the top, down the left side and to the bottom
  const ring = (r: number): Vec2[] => Array.from({ length: 28 }, (_, k): Vec2 => [5 + r * Math.cos((-k * Math.PI) / 18), 5 + r * Math.sin((-k * Math.PI) / 18)]);
  arc.paths = [5.5, 3.5].map((r) => ({ closed: false, nodes: ring(r).map((p) => ({ p })) }));
  const out = sewGlyph([up, bar, arc], [3, -5], [5, 9.5], "ltr");
  const ends = (o: DesignObject) => [o.start ?? o.paths[0].nodes[0].p, o.end ?? o.paths[0].nodes.at(-1)!.p];
  const k = out.findIndex((o) => o.id === "accent"), last = Math.max(...out.map((o, i) => (o.id === "arc" ? i : -1)));
  check(k >= 0 && k < last, `pc.4 the accent is sewn before the arc that covers its thread (${out.map((o) => o.id).join(" ")})`);
  const jumps = out.flatMap((o, i) => (o.link === "jump" ? [[ends(o)[1], ends(out[i + 1])[0]]] : []));
  const low = Math.max(...jumps.flat().map((p) => p[1]));
  check(jumps.length > 0 && low < 2, `pc.4 the thread to the accent does not go down to the bar (${jumps.length} jumps, lowest at ${low.toFixed(2)})`);
}
done("pezzi-corti");
