// Module q (rev 2773): the routes a font has for its letters, worked out beforehand.
//   q.246 a letter is known by its drawing, wherever it stands; one that changed is not
//   q.247 a table is read as it was written; one that is not right is none
//   q.248 only the routes the font has are sewn: without them nothing is worked out; a font of another version has none
//   q.249 every letter of a font of the program is known by the very name it had when the routes were made: columnsOf,
//          the sides and joinsKey have not changed a point (else every font would lose its routes, and nobody would see it)

import { check, done } from "../../core/testkit";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { loadFont, type EmbroideryFont } from "../../../lib/fonts";
import type { DesignObject } from "../../../types";
import { satin, wireAppEngine } from "../fontkit";
import { placesOf } from "../../optimizer/giunte";
import { columnsOf } from "./columns";
import { joiner, type JoinAsk } from "./joinRun";
import { piecesOf } from "./hand";
import { fontJoins, joinsKey, JOINS_VERSION, packJoins, readJoins, tableOf, writeJoins, type FontJoins, type JoinTable } from "./joins";
import { OUR, serveOurFonts } from "../ourFonts"; // module w (B48): our fonts in place of the Ink/Stitch ones

/** Fonts of the program: their letters all in satin columns, and all their names together (version 2). */
// module w (B48): two of the program's own fonts (they were geneva_simple and ags_garamond_latin_grec)
const NAMES: [string, number, string][] = [
  [OUR.base, 86, "7f13f70496a41475"],
  [OUR.lastra, 86, "3d79af11630dd302"],
];

const same = (what: string, got: unknown, want: unknown) => {
  const [a, b] = [JSON.stringify(got), JSON.stringify(want)];
  check(a === b, a === b ? what : `${what}: ${a} instead of ${b}`);
};
const L = (x = 0, h = 15): DesignObject[] => [satin("stem", x + 1, -h, x + 1, 0, 2), satin("foot", x + 1, -1, x + 7, -1, 2)];
const cols = (o: DesignObject[]) => columnsOf(o)!;

const key = joinsKey(cols(L()));
same("q.246 the same letter farther along the line", joinsKey(cols(L(31.7))), key);
check(joinsKey(cols(L(0, 15.01))) !== key, "q.246 a stem a hundredth taller is another letter");
check(joinsKey([...cols(L())].reverse()) !== key, "q.246 its columns in another order too");

// the stem from its foot up, then the first half of the foot on a run, one pair joined at its end, a dot's way before it
const table: JoinTable = { v: [[100, 0], [100, -1500], [100, -1500, 0, 1400]], s: [[0, -1, -10000, 0, 0, 1, -1], [1, 0, 5000, 1, -1, -2, 2, 0, 120]], r: [[0, 1, 1, 2, 1400]], q: [0, 3, 1, 3, 0, 0] };
const [a, b] = cols(L());
const route = {
  steps: [
    { object: a.id, start: [1, 0], end: [1, -15] },
    { object: b.id, start: [1, -1], end: [4, -1], via: [[1, -15], [1, -1]], span: { from: [1, -1], to: [4, -1] }, at: [0, 0.5], hop: { after: 0, mm: 1.2 } },
  ],
  joints: [{ step: 1, end: "to", pairs: 1 }],
  cuts: 1,
  on: 2,
  run: 14,
  turned: [],
};
same("q.247 the pairs, the route and the one there is none for", [...readJoins(cols(L()), table)!], [["0,3", route], ["3,0", null]]);
const written = readJoins(cols(L(5)), writeJoins(cols(L()), readJoins(cols(L()), table)!))!;
same("q.247 written and read again, for the letter farther along", written.get("0,3"), JSON.parse(JSON.stringify(readJoins(cols(L(5)), table)!.get("0,3"))));
same("q.247 a table that names what it has not", [readJoins(cols(L()), { ...table, r: [[7, 0, 0, 0]] }), readJoins(cols(L()), { ...table, q: [0, 1, 9] })], [undefined, undefined]);

const ask = (x: number): JoinAsk => ({ key: "L", divide: true, place: [1, 0, 0, 1, x, 0], word: 0, now: { start: [1, -15], end: [7, -1] } });
const routes = (t?: JoinTable) => joiner()({ id: 0, row: [ask(0), ask(8)], sewn: 2.75, shapes: [["L", { columns: cols(L()), ...(t ? { table: t } : {}) }]] }).routes;
same("q.248 without a table nothing is worked out", routes(), [null, null]);
const places = placesOf(cols(L())).map((_, i) => i);
const pairs = (to: (i: number) => number) => places.flatMap((i) => places.flatMap((j) => [i, j, to(i)]));
same("q.248 nor with one that has none for any pair", routes({ v: [], s: [], r: [], q: pairs(() => 0) }), [null, null]);
const given = routes({ ...table, s: [table.s[0], table.s[1].slice(0, 7)], q: pairs((i) => (i === 0 ? 1 : 0)) });
check(given.some(Boolean) && given.every((x) => !x || x.run === 14), "q.248 with one, only the routes it has");

void (async () => {
  const kept = await packJoins({ [key]: table, broken: { v: 1 } } as unknown as FontJoins);
  const read = (await fontJoins(JSON.parse(JSON.stringify(kept))))!;
  same("q.248 a font's, as it was kept; a letter it has none for, and one that is wrong", [tableOf(read, cols(L(3))), tableOf(read, cols(L(0, 14)))], [table, undefined]);
  same("q.248 of another version, unreadable, or none", [await fontJoins({ ...kept, version: JOINS_VERSION + 1 }), await fontJoins({ ...kept, letters: "AAAA" }), await fontJoins(undefined)], [undefined, undefined, undefined]);

  await wireAppEngine();
  const g = globalThis as unknown as { fetch: typeof fetch };
  const real = g.fetch;
  g.fetch = (async (u: string) => (String(u).startsWith("/embroidery-fonts/") ? new Response(readFileSync(path.join(process.cwd(), "public", u))) : real(u))) as typeof fetch;
  serveOurFonts();
  for (const [name, count, want] of NAMES) {
    const font = (await loadFont(name)) as EmbroideryFont;
    const keys: string[] = [];
    for (const ch of [...font.names].sort()) {
      const objects = piecesOf((await font.glyph(ch))?.objects ?? []);
      const c = columnsOf(objects.map((o, i) => ({ ...o, id: `o${i}`, thread: "t" })), 12);
      if (c) keys.push(`${ch} ${joinsKey(c)}`);
    }
    same(`q.249 ${font.name}: its letters are known`, [keys.length, createHash("sha256").update(keys.join("\n")).digest("hex").slice(0, 16)], [count, want]);
  }
  done("joins");
})();
