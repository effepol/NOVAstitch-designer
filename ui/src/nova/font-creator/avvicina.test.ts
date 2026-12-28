// NOVAstitch (module p, board P19/P20): «Avvicina le lettere» in the Font Creator's spacing.
// av.1 the rule is module v's distanze.py: on a small made-up font (avvicina-prova.json, with what distanze.py makes of
//      it) the same widths and pairs within 0.01 mm, the same pairs left wide;
// av.2 the button on a font being made: the widths go into the right margins (the ink and the left margin stay), the
//      pairs written are listed as the program's (autoPairs); a pair set by hand stays where it was, its value moved
//      with the new width (v, V104), unless «Rifai anche le coppie messe a mano»; a pair moved by hand afterwards is the
//      user's again;
// av.3 fonts left as they are (v, V104): «Don't optimize», from 75 mm up, a medallion (by its id, V110).

import { check, done } from "../core/testkit";
import type { DesignObject } from "../../types";
import { closeUp } from "./avvicina";
import { inkBounds, PX, setText } from "./glyphs";
import { emptyGlyph, newFont, type FontProject } from "./model";
import { setCapHeight } from "./guides";
import { autoPairs, closeUpFont, closeUpRefusal, handPairs, pairDistance, setPairDistance } from "./spacing";
import prova from "./avvicina-prova.json";

type Nsd = { name: string; advance: number; objects: DesignObject[] };
const P = prova as unknown as { font: { capHeight: number; minScale: number; glyphs: Nsd[]; kerning: { left: string; right: string; value: number }[] }; attese: { advance: Record<string, number>; kerning: Record<string, number>; wide: string[] } };

// --- av.1
const kerning = Object.fromEntries(P.font.kerning.map((k) => [`${k.left} ${k.right}`, k.value]));
const r = closeUp({ letters: P.font.glyphs, capHeight: P.font.capHeight, minScale: P.font.minScale, kerning });
const advOff = Object.entries(P.attese.advance).filter(([c, v]) => Math.abs((r.advance[c] ?? NaN) - v) > 0.01);
check(!advOff.length, `av.1 the widths as distanze.py's (${advOff.map(([c, v]) => `${c} ${v} → ${r.advance[c]}`).join(", ") || "all " + Object.keys(P.attese.advance).length})`);
const mine: Record<string, number> = {};
for (const [k, v] of Object.entries(kerning)) if (!(k in r.pairs)) mine[k] = v;
for (const [k, v] of Object.entries(r.pairs)) if (v) mine[k] = v;
const keys = new Set([...Object.keys(mine), ...Object.keys(P.attese.kerning)]);
const pairOff = [...keys].filter((k) => Math.abs((mine[k] ?? 0) - (P.attese.kerning[k] ?? 0)) > 0.0101);
check(!pairOff.length, `av.1 the pairs as distanze.py's (${pairOff.join(", ") || keys.size + " pairs"})`);
check(JSON.stringify(r.wide.map(([a, b]) => a + b)) === JSON.stringify(P.attese.wide), "av.1 the same pairs left wide");

// --- av.2 the same font as the Font Creator holds it: ink anywhere, margins around it
let f: FontProject = newFont();
f.guides = setCapHeight(f.guides, P.font.capHeight);
f.info = { ...f.info, name: "Prova", min_scale: P.font.minScale, kerning_pairs: { "A V": 1.5 / PX } };
for (const g of P.font.glyphs) {
  const objects = g.objects.map((o) => Object.assign({ visible: true, locked: false, trimAfter: false, stopAfter: false }, o) as DesignObject);
  const b = inkBounds(objects)!;
  f = { ...f, glyphs: { ...f.glyphs, [g.name]: { ...emptyGlyph(), status: "done", objects, margins: { left: b.x, right: g.advance - b.x - b.w } } } };
}
check(handPairs(f).length === 1, "av.2 «A V» is the user's pair");
const gapAV = (x: FontProject) => {
  const o = setText(x, "AV");
  const a = inkBounds(o.filter((q) => q.id.endsWith("-0")))!, v = inkBounds(o.filter((q) => q.id.endsWith("-1")))!;
  return v.x - (a.x + a.w);
};
const before = gapAV(f);
const inkA = f.glyphs.A.margins!.left;
const { font: g, report } = closeUpFont(f);
check(report.widths > 0 && report.pairs > 0 && report.kept === 1, `av.2 widths ${report.widths}, pairs ${report.pairs}, the user's kept ${report.kept}`);
check(g.glyphs.A.margins!.left === inkA && g.glyphs.A.objects === f.glyphs.A.objects, "av.2 the ink and the left margin stay");
check(Math.abs(gapAV(g) - before) < 0.01, `av.2 «AV» set by hand: in its place (${before.toFixed(2)} → ${gapAV(g).toFixed(2)} mm)`);
check(autoPairs(g).size === report.pairs && !autoPairs(g).has("A V"), "av.2 the pairs written are the program's; «A V» is not");
const redo = closeUpFont(f, true);
check(redo.report.kept === 0 && Math.abs(pairDistance(redo.font, "A", "V") - pairDistance(g, "A", "V")) > 0.01, "av.2 «Rifai anche le coppie messe a mano»: «A V» worked out too");
const k0 = [...autoPairs(g)][0];
const [a0, b0] = k0.split(" ");
const moved = setPairDistance(g, a0, b0, pairDistance(g, a0, b0) - 0.5);
check(!autoPairs(moved).has(k0) && handPairs(moved).includes(k0), `av.2 «${a0}${b0}» moved by hand: the user's now`);

// --- av.3
check(closeUpRefusal(g) === null, "av.3 this font can be brought closer");
check(closeUpRefusal({ ...g, noOptimize: true }) === "noOptimize", "av.3 «Don't optimize»: left as it is");
check(closeUpRefusal(g, "app.novastitch.font.nova-medaglione-tondo") === "medallion" && closeUpRefusal(g, "app.novastitch.font.nova-cortile") === null, "av.3 a medallion, known by its id: left as it is; another id: brought closer");
check(closeUpRefusal({ ...g, guides: setCapHeight(g.guides, 80), info: { ...g.info, min_scale: 1 } }) === "large", "av.3 letters from 80 mm at the smallest size: left as they are");

done("Avvicina le lettere");
