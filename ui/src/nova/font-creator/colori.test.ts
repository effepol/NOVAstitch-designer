// NOVAstitch (module q, data, Architect, B98, rev 2616): a letter in several colours, in a font file.
//   q.176 what a file does not say is as the standard says it, whatever the design's fabric
//   q.177 the letter as the font has it: order, colours, trims, stops; one colour and no stop: sewn as before
//   q.178 written with the font or put in as a drawing: the same stitches
//   q.179 a letter with a great deal of ink does not stop the program

import { readFileSync } from "node:fs";
import { check, done } from "../core/testkit";
import { defaultStitch, setFabricDefaults } from "../../lib/geometry";
import { DEFAULT_TEXT, type TextSpec } from "../../lib/text";
import { layoutText, type LetterPlace } from "../../lib/textLayout";
import { emptyDoc } from "../../store";
import type { DesignObject, StitchDocument, SubPath, Vec2 } from "../../types";
import { planOf, wasmEngine } from "./fontkit";
import { letteringPass, sewLetter, type LetteringNova } from "./lettering";
import { FILE_STITCH, letteringFont, readFontFile } from "./nsdFont";

void wasmEngine;
const same = (msg: string, a: unknown, b: unknown) => check(JSON.stringify(a) === JSON.stringify(b), `${msg}${JSON.stringify(a) === JSON.stringify(b) ? "" : `: ${JSON.stringify(a)?.slice(0, 300)} not ${JSON.stringify(b)?.slice(0, 300)}`}`);
const line = (pts: Vec2[], closed = false): SubPath => ({ closed, nodes: pts.map((p) => ({ p })) }) as SubPath;
const threads = ["#2f4560", "#6f9160", "#d9828b", "#efc7a4", "#e0a93b"].map((color, i) => ({ id: `f${i}`, name: "", color }));
const satin = (id: string, thread: string, x: number, more: object = {}) => ({ id, thread, paths: [line([[x, 0], [x, -20]]), line([[x + 3, 0], [x + 3, -20]])], stitch: { type: "satin", spacing: 0.4 }, ...more });
// a column, a fill over it, a line, a column over the fill, and the first colour's own line: nothing said that is the standard's
const drawing = [
  satin("a", "f0", 0),
  satin("a2", "f0", 27, { trimAfter: true }),
  { id: "b", thread: "f1", paths: [line([[1, -4], [29, -4], [29, -14], [1, -14]], true)], stitch: { type: "fill", rowSpacing: 0.4 }, link: "jump" },
  { id: "c", thread: "f2", paths: [line([[2, -9], [28, -9]])], stitch: { type: "running" }, trimAfter: true },
  satin("d", "f3", 12, { trimAfter: true }),
  { id: "e", thread: "f4", paths: [line([[6, -6], [24, -12]])], stitch: { type: "running", length: 2 } },
];
const fontOf = (objects: object[]) =>
  letteringFont(readFontFile(new TextEncoder().encode(JSON.stringify({
    version: 1, content: "font", name: "x", threads: [], objects: [],
    font: { id: "org.example.colours", rev: 1, name: "Colours", capHeight: 20, minScale: 0.9, maxScale: 1.25, space: 5, direction: "ltr", threads, glyphs: [{ name: "A", advance: 30, objects }] },
    nova: { schemaVersion: 1, app: { name: "x", version: "1" } },
  }))), "nsd:colours");
const lay = async (objects: object[], more: object = {}, passes = true) => {
  const places = new Map<number, LetterPlace>();
  const spec = { ...DEFAULT_TEXT, group: "g", content: "AA", font: "nsd:colours", size: 20, align: "left", anchor: [20, 60], thread: "f0", borderThread: "f0", palette: threads.map((t) => t.id), ...more } as unknown as TextSpec;
  const objs = await layoutText(spec, fontOf(objects), places);
  return passes ? letteringPass(spec, objs, undefined, undefined, places).objs : objs;
};
const plain = (objs: DesignObject[]) => objs.map(({ id: _i, name: _n, text: _t, ...o }) => (void _i, void _n, void _t, o));

void (async () => {
  // --- q.176
  const schema = JSON.parse(readFileSync("../schema/core.schema.json", "utf8")) as { $defs?: Record<string, never>; definitions?: Record<string, never> };
  const defs = (schema.$defs ?? schema.definitions) as unknown as Record<string, { properties: Record<string, { default?: unknown }> }>;
  for (const [type, def] of [["running", "RunningParams"], ["satin", "SatinParams"], ["fill", "FillParams"]] as const)
    for (const [k, v] of Object.entries(FILE_STITCH[type])) same(`q.176 ${type}.${k} is the standard's`, v, defs[def].properties[k]?.default);
  const firstOf = async () => (await fontOf(drawing).glyph("A"))!.objects.map((o) => o.stitch);
  const before = await firstOf();
  setFabricDefaults(() => ({ satin: { pullComp: 0.9, centerWalk: false }, fill: { underlay: false }, running: { length: 9 } }));
  check((defaultStitch("satin") as { pullComp: number }).pullComp === 0.9, "q.176 the design's fabric gives other values to new shapes");
  same("q.176 …not to the font's letters", await firstOf(), before);
  setFabricDefaults(() => ({}));
  const glyph = (await fontOf(drawing).glyph("A"))!;
  (glyph.objects[2].stitch as unknown as { center: number[] }).center[0] = 7;
  same("q.176 a letter changed does not change the values of the next", FILE_STITCH.fill.center, [0.5, 0.5]);

  // --- q.177
  for (const size of [20, 25]) same(`q.177 as the font has it, at ${size} mm`, plain(await lay(drawing, { size })), plain(await lay(drawing, { size }, false)));
  same("q.177 the colours, one letter after the other", (await lay(drawing)).map((o) => o.thread).filter((t, i, l) => t !== l[i - 1]).join(" "), "f0 f1 f2 f3 f4 f0 f1 f2 f3 f4");
  same("q.177 …and no mark that would let «Ottimizza» mix them", (await lay(drawing)).filter((o) => o.nova?.letterPiece).length, 0);
  const one = drawing.map((o) => ({ ...o, thread: "f0" }));
  check(JSON.stringify(plain(await lay(one))) !== JSON.stringify(plain(await lay(one, {}, false))), "q.177 in one colour it is sewn by the lettering's rules, as before");
  const stop = one.map((o, i) => (i === 3 ? { ...o, stopAfter: true } : o));
  same("q.177 …unless it has a stop: the font's order, and the stop", plain(await lay(stop)), plain(await lay(stop, {}, false)));
  same("q.177 …one for each letter", (await lay(stop)).filter((o) => o.stopAfter).length, 2);
  check(JSON.stringify(plain(await lay(drawing, { nova: { ends: "near" } as LetteringNova }))) !== JSON.stringify(plain(await lay(drawing))), "q.177 another rule for the ends, chosen by the person, still holds");

  // --- q.178: the drawing as a design has it, what is not said left to the engine
  const sew = (objects: unknown[]) => {
    const p = planOf({ ...emptyDoc(), threads, objects } as unknown as StitchDocument);
    return { flags: [...p.flags], coords: [...p.coords].map((x) => Math.round(x * 100) / 100) };
  };
  const written = await lay(drawing, { content: "A", anchor: [0, 0] });
  const [dx, dy] = [0, 1].map((k) => written[0].paths[0].nodes[0].p[k] - drawing[0].paths[0].nodes[0].p[k]);
  const at = ([x, y]: Vec2): Vec2 => [x + dx, y + dy];
  const drawn = drawing.map((o) => ({ ...o, name: "", paths: o.paths.map((s) => ({ ...s, nodes: s.nodes.map((n) => ({ ...n, p: at(n.p) })) })) }));
  const [a, b] = [sew(written), sew(drawn)];
  same("q.178 the same commands", a.flags, b.flags);
  check(a.coords.length === b.coords.length && a.coords.every((x, i) => Math.abs(x - b.coords[i]) < 0.02), "q.178 the same stitches");

  // --- q.179
  const many = Array.from({ length: 200000 }, (_, i): Vec2 => [10 + 9 * Math.cos((i / 200000) * 6.283), -10 + 9 * Math.sin((i / 200000) * 6.283)]);
  const big = [{ id: "a", thread: "f0", paths: [line(many, true)], stitch: { type: "running" } }, { id: "b", thread: "f0", paths: [line([[30, 0], [30, -20]])], stitch: { type: "running" } }].map((o) => ({ name: "", visible: true, locked: false, trimAfter: false, stopAfter: false, ...o, stitch: { ...FILE_STITCH.running, ...o.stitch } })) as unknown as DesignObject[];
  check(sewLetter(big, [30, -20], [1, -10]).length >= 2, "q.179 200 000 points in one letter: sewn");

  done("letters in several colours (B98)");
})();
