// NOVAstitch (module p, board P19–P22): the exit check in «Controlla il font».
// us.1 the measures are module v's controllo.py: on a letter sewn by the engine (uscita-prova.json, a made-up «b» with its
//      pieces in the wrong order, at 25 mm, with what controllo.py makes of the same stitches) the same thread on top,
//      the same pieces, the same thread over the hole, the same «sticks out», the same columns not sewn (their bare part
//      within one point in a hundred: here the column is drawn piece by piece, there as one shape);
// us.2 the check on a font being made, as the user starts it: each row says at which size, from 3 mm a defect and from
//      0.3 mm a warning, defects first; the red circle falls on the letter;
// us.3 what is not looked at is said (0 on #677): capitals under 7 mm, the parts skipped each in a row «Non guardato»;
//      a letter the engine refuses is «Non guardato», and the others are still checked.

import { check, done } from "../core/testkit";
import type { DesignObject, Vec2 } from "../../types";
import { setLanguage } from "../core/i18n";
import { registerTextPass } from "../core/textPasses";
import { authorsPass } from "./authorLetters";
import { wasmEngine, wireAppEngine } from "./fontkit";
import { inkBounds } from "./glyphs";
import { setCapHeight } from "./guides";
import { emptyGlyph, newFont } from "./model";
import { bare, inSight, sticksOut, type Rec } from "./uscita";
import { exitCheck } from "./uscitaRun";
import prova from "./uscita-prova.json";

const P = prova as unknown as { O: DesignObject[]; rr: Rec[]; copy: Rec[]; extra: DesignObject; expect: { mm: number; pieces: number[]; empty: number; sporge: number; scoperte: [number, number][]; scoperte0: unknown[] } };
const near = (a: number, b: number) => Math.abs(a - b) < 1e-6;

// --- us.1
const v = inSight(P.O, P.rr, P.copy);
const pieces = v.pieces.map((p) => p[0]).sort((a, b) => a - b), want = [...P.expect.pieces].sort((a, b) => a - b);
check(near(v.mm, P.expect.mm) && pieces.length === want.length && pieces.every((x, i) => near(x, want[i])) && near(v.empty, P.expect.empty), `us.1 thread on top as controllo.py's: ${v.mm} mm, pieces ${pieces.map((x) => x.toFixed(2))}, over the hole ${v.empty} (${P.expect.mm}, ${want.map((x) => x.toFixed(2))}, ${P.expect.empty})`);
const b0 = bare(P.O, P.rr), b1 = bare([...P.O, P.extra], P.rr);
check(near(sticksOut(P.O, P.rr), P.expect.sporge) && !b0.length && !P.expect.scoperte0.length && JSON.stringify(b1.map(([i]) => i)) === JSON.stringify(P.expect.scoperte.map(([i]) => i)) && b1.every(([, k], i) => Math.abs(k - P.expect.scoperte[i][1]) < 0.01), `us.1 «sticks out» and the columns not sewn as controllo.py's (${JSON.stringify(b1)})`);

// --- us.2
(async () => {
  setLanguage("it");
  await wireAppEngine();
  registerTextPass({ id: "k.rami", module: "k", pass: (s, o, c) => authorsPass(s, o, c, wasmEngine.plan) });
  const f = newFont();
  f.guides = setCapHeight(f.guides, 15.25);
  f.info = { ...f.info, name: "Prova", font_license: "OFL" };
  // the «b» of us.1 and an «l» of one of its columns: nothing to say on it
  const k = 15.25 / 25;
  const back = inkBounds(P.O)!;
  const b = P.O.map((o) => ({ ...o, thread: f.threads[0].id, paths: o.paths.map((s) => ({ ...s, nodes: s.nodes.map((n) => ({ ...n, p: [(n.p[0] - back.x) * k, (n.p[1] - back.y - back.h) * k] as Vec2 })) })) }));
  const l = [b.find((o) => o.stitch.type === "satin" && o.paths[0].nodes.length === 2) ?? b[0]];
  f.glyphs.b = { ...emptyGlyph(), status: "done", objects: b };
  f.glyphs.l = { ...emptyGlyph(), status: "done", objects: l };
  const r = await exitCheck(f, wasmEngine);
  const sizes = r.sizes.map((x) => Math.round(x * 10) / 10);
  const atSize = r.rows.every((x) => new RegExp(`a ${String(Math.round(x.mm * 10) / 10).replace(".", ",")} mm: `).test(x.text));
  const order = r.rows.map((x) => x.level).join(" ");
  const top = r.rows.find((x) => x.ch === "b" && x.level === "defect" && /filo in vista/.test(x.text));
  const ink = inkBounds(b)!;
  const inside = !!top?.at && top.at[0] >= ink.x - 1 && top.at[0] <= ink.x + ink.w + 1 && top.at[1] >= ink.y - 1 && top.at[1] <= ink.y + ink.h + 1;
  check(sizes.length === 2 && atSize && !!top && /^(defect )*(warning )*(unseen ?)*$/.test(order + " "), `us.2 rows at the two sizes ${sizes.join(" and ")}, each saying which, defects first: ${r.rows.map((x) => `[${x.level}] ${x.text}`).join(" · ")}`);
  check(inside && !r.rows.some((x) => x.ch === "l"), `us.2 the red circle on the «b» (${JSON.stringify(top?.at)} in ${JSON.stringify(ink)}), nothing on the «l»`);
  // --- us.3
  const g = { ...f, guides: setCapHeight(f.guides, 5) };
  const broken = { ...wasmEngine, plan: async (doc: Parameters<typeof wasmEngine.plan>[0]) => (doc.objects.length === 1 ? Promise.reject(new Error("prova")) : wasmEngine.plan(doc)) };
  const r3 = await exitCheck(g, broken);
  const un = r3.rows.filter((x) => x.level === "unseen").map((x) => x.text);
  const lUnseen = r3.rows.some((x) => x.ch === "l" && x.level === "unseen" && /non guardata.*prova/.test(x.text));
  const bLooked = r3.rows.some((x) => x.ch === "b" && x.level !== "unseen");
  check(un.some((x) => /il pezzo non si cuce.*meno di 7 mm/.test(x)) && un.some((x) => /file di lettere.*meno di 7 mm/.test(x)), `us.3 under 7 mm, the parts skipped are said: ${un.filter((x) => /Non guardato/.test(x)).join(" · ")}`);
  check(lUnseen && bLooked && !r3.stopped, `us.3 the «l» the engine refuses is «Non guardato», the «b» still checked: ${r3.rows.filter((x) => x.ch === "l").map((x) => x.text).join(" · ")}`);
  done("controllo d'uscita");
})();
