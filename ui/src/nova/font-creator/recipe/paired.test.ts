// Module q (B126): a column's sides paired as the engine pairs them.
//   q.208 the middle line is the engine's, on every letter of some of the program's fonts, rungs, nodes and lines with a width included
//   q.209 a ring with its sides drawn in opposite directions: the middle stays between them, and every part is sewn

import { readFileSync } from "node:fs";
import path from "node:path";
import { check, done } from "../../core/testkit";
import type { DesignObject, StitchDocument, Vec2 } from "../../../types";
import { loadFont, type EmbroideryFont } from "../../../lib/fonts";
import { optimizerEngine } from "../../optimizer/optimizerEngine";
import { engineCalls } from "../../optimizer/stradaAEngine";
import { satin, wireAppEngine } from "../fontkit";
import { emptyDoc } from "./emptyDoc";
import { evenSides, pairedSides } from "./paired";
import { OUR, serveOurFonts } from "../ourFonts"; // module w (B48): our fonts in place of the Ink/Stitch ones

const g = globalThis as unknown as { fetch: typeof fetch };
const real = g.fetch;
g.fetch = (async (u: string) => (String(u).startsWith("/embroidery-fonts/") ? new Response(readFileSync(path.join(process.cwd(), "public", u))) : real(u))) as typeof fetch;
serveOurFonts();

const dist = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const toLine = (p: Vec2, l: Vec2[]) => {
  let best = Infinity;
  for (let i = 1; i < l.length; i++) {
    const [x, y] = [l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]];
    const u = Math.max(0, Math.min(1, ((p[0] - l[i - 1][0]) * x + (p[1] - l[i - 1][1]) * y) / (x * x + y * y || 1)));
    best = Math.min(best, Math.hypot(p[0] - l[i - 1][0] - x * u, p[1] - l[i - 1][1] - y * u));
  }
  return best;
};

(async () => {
  await wireAppEngine();
  const eng = optimizerEngine();
  const centreOf = (objects: DesignObject[], id: string) => {
    const doc = { ...emptyDoc(), threads: [{ id: "k1", name: "", color: "#000000", brand: "", code: "" }], objects } as StitchDocument;
    return engineCalls(eng).centreOf!(JSON.stringify(doc), id);
  };

  // q.208
  // module w (B48): some of the program's own fonts (they were six Ink/Stitch ones)
  for (const name of [OUR.base, OUR.lastra, OUR.terminale, OUR.risacca, "app.novastitch.font.nova-trave", "app.novastitch.font.nova-telescrivente"]) {
    const font = (await loadFont(name)) as EmbroideryFont;
    let [n, worst] = [0, 0];
    let where = "";
    for (const ch of "AEHORSaegos08") {
      const x = await font.glyph(ch, font.variant).catch(() => null);
      const objects = (x?.objects ?? []).map((o, i) => ({ ...o, id: `o${i}`, thread: "k1" }) as DesignObject);
      for (const o of objects) {
        const mine = pairedSides(o);
        const theirs = o.stitch.type === "satin" ? centreOf([o], o.id) : null;
        if (!mine || !theirs || theirs.points.length < 2) continue;
        n++;
        const line = mine.map((p) => p.mid);
        const d = Math.max(...theirs.points.map((p) => toLine(p, line)), ...line.map((p) => toLine(p, theirs.points)));
        if (d > worst) [worst, where] = [d, `${ch} ${o.id}`];
      }
    }
    check(n > 10 && worst < 0.1, `q.208 ${font.name}: ${n} columns, the middle line off the engine's by ${worst.toFixed(3)} mm at most (${where})`);
  }

  // q.209
  const ring = (r: number, turned: boolean) => ({ closed: false, nodes: Array.from({ length: 41 }, (_, i) => { const a = ((turned ? 40 - i : i) * Math.PI) / 20; return { p: [10 + r * Math.sin(a), -10 - r * Math.cos(a)] as Vec2 }; }) });
  const rung = (a: number) => ({ closed: false, nodes: [6.8, 9.2].map((r) => ({ p: [10 + r * Math.sin(a), -10 - r * Math.cos(a)] as Vec2 })) });
  const o = { ...satin("o", 0, 0, 0, 5, 2), paths: [ring(9, false), ring(7, true), rung(1), rung(2.5), rung(4), rung(5.5)] } as DesignObject;
  const sides = evenSides(o, 60)!;
  const off = Math.max(...sides[0].map((p, i) => Math.abs(dist([(p[0] + sides[1][i][0]) / 2, (p[1] + sides[1][i][1]) / 2], [10, -10]) - 8)));
  check(off < 0.2, `q.209 the middle of a ring stays between its sides (off by ${off.toFixed(2)} mm)`);

  done("paired");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
