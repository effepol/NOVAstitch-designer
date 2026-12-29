// NOVAstitch (module q, data, Architect, B115): a lettering really optimised («Hotel», a font of the program, columns
// divided), then handled with the window's own commands. Moved, turned by 90°, mirrored, copied, imported, saved and
// opened again: the same stitches, each in its place; scaled: every row. Not optimised: nothing changes either.
//   q.192 the commands of the window  ·  q.193 pasted, duplicated, imported (a copy of the optimised one: the design before, B140)  ·  q.194 saved and opened again
//   q.195 a design saved broken by a version before: «De-ottimizza», then «Ottimizza» again, gives it back whole
//   q.196 «De-ottimizza» after a move, a turn, a mirror, a scale: as the same done to the design not optimised (rev 2651)
// B137 (rev 2935): the window no longer moves, turns or mirrors an optimised design (it is locked whole); those commands
// leave it as it is. The moves of q.194–q.196 are done as a version before 0.8 did them and saved them.

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { centerInHoop, mergeImported, nudge } from "../../lib/actions";
import { copySelection, mirrorObjects, mirrorSelection, pasteClipboard, rotateSelection } from "../../lib/arrange";
import { loadFont } from "../../lib/fonts";
import { objectBounds, rotateAbout, scaleAbout, transformObject, translateMat, unionBoxes, type Mat } from "../../lib/geometry";
import { DEFAULT_TEXT, type TextSpec } from "../../lib/text";
import { layoutText } from "../../lib/textLayout";
import { emptyDoc, useStore } from "../../store";
import type { StitchDocument, Vec2 } from "../../types";
import { readProject } from "../format/read";
import { nsdBytes } from "../format/serialize";
import { deoptimizeDesign } from "../optimizer/deoptimize";
import { optimizerEngine } from "../optimizer/optimizerEngine";
import { PROGRAM_SEARCH } from "../optimizer/params";
import { stradaAAnswer } from "../optimizer/stradaAEngine";
import { planOf, wireAppEngine } from "./fontkit";
import { letteringPass } from "./lettering";

const g = globalThis as unknown as { fetch: (u: string) => Promise<Response> };
const before = g.fetch;
g.fetch = async (u) => (String(u).startsWith("/embroidery-fonts/") ? new Response(readFileSync(path.join(process.cwd(), "public", String(u)))) : before(u));

type Move = (p: Vec2) => Vec2;
const sewn = (doc: StitchDocument) => planOf(doc).flags.reduce((n, f) => n + (f & 3 ? 0 : 1), 0);
/** The farthest a stitch is from where `f` takes it, mm; Infinity: not the same stitches. */
function off(was: StitchDocument, now: StitchDocument, f: Move): number {
  const [a, b] = [planOf(was), planOf(now)];
  if (a.flags.length !== b.flags.length || a.flags.some((x, i) => x !== b.flags[i])) return Infinity;
  let worst = 0;
  for (let i = 0; i < a.flags.length; i++) {
    const [x, y] = f([a.coords[2 * i], a.coords[2 * i + 1]]);
    worst = Math.max(worst, Math.hypot(x - b.coords[2 * i], y - b.coords[2 * i + 1]));
  }
  return worst;
}
const optimised = (doc: StitchDocument) => stradaAAnswer(optimizerEngine(), { doc, params: PROGRAM_SEARCH } as Parameters<typeof stradaAAnswer>[1]).doc as StitchDocument | undefined;
const all = (doc: StitchDocument) => doc.objects.map((o) => o.id);
/** `run` on the whole design, as from the window; gives the design after. */
const after = (doc: StitchDocument, run: () => void) => {
  useStore.setState({ doc, selection: all(doc) });
  run();
  return useStore.getState().doc;
};

void (async () => {
  await wireAppEngine();
  const font = await loadFont("emb:amitaclo");
  const spec = { ...DEFAULT_TEXT, group: "g", content: "Hotel", font: "emb:amitaclo", size: (font as unknown as { size: number }).size, anchor: [200, 150], thread: "filo", borderThread: "filo" } as TextSpec;
  const empty = { ...emptyDoc(), hoop: { ...emptyDoc().hoop, width: 600, height: 400 }, threads: [{ id: "filo", name: "", color: "#000000" }] } as StitchDocument;
  const plain: StitchDocument = { ...empty, objects: letteringPass(spec, await layoutText(spec, font)).objs };
  const opt = optimised(plain)!;
  const cut = opt.objects.filter((o) => o.span).length;
  check(cut > 5, `«Hotel» optimised: ${cut} visits of divided columns, ${sewn(opt)} stitches`);

  for (const [name, doc] of [["optimised", opt], ["not optimised", plain]] as [string, StitchDocument][]) {
    const box = unionBoxes(doc.objects.map(objectBounds))!;
    const [cx, cy] = [box.x + box.w / 2, box.y + box.h / 2];
    const same = (what: string, now: StitchDocument, f: Move) => { const w = off(doc, now, f); check(w < 0.02, `${what}, ${name}: every stitch in its place (${w.toFixed(3)} mm)`); };
    if (doc === opt) {
      // B137: locked whole, the window's commands leave it as it is
      for (const [what, run] of [["the arrows", () => nudge(37, -21)], ["centred in the hoop", centerInHoop], ["turned by 90°", () => rotateSelection(90)], ["mirrored", () => mirrorSelection("h")]] as [string, () => void][])
        check(after(doc, run) === doc, `q.192 ${what}, optimised: not done (B137, locked whole)`);
    } else {
    same("q.192 moved with the arrows", after(doc, () => nudge(37, -21)), ([x, y]) => [x + 37, y - 21]);
    same("q.192 centred in the hoop", after(doc, centerInHoop), ([x, y]) => [x + 300 - cx, y + 200 - cy]);
    const turned = after(doc, () => rotateSelection(90));
    const back = after(turned, () => rotateSelection(-90));
    const a = planOf(turned).coords, b = planOf(doc).coords;
    const cw = Math.sign((a[0] - cx) * (cy - b[1]) || 1); // which way +90 turns on the canvas
    same("q.192 turned by 90°", turned, ([x, y]) => [cx + cw * (cy - y), cy + cw * (x - cx)]);
    same("q.192 turned and turned back", back, (p) => p);
    // the window's mirror begins every two-rail column on the other rail, on purpose (arrange.ts: the slant stays):
    // that choice taken back, every stitch is mirrored; with it, the columns are as whole as before
    for (const axis of ["h", "v"] as const) {
      const now = after(doc, () => mirrorSelection(axis));
      const rails = { ...now, objects: now.objects.map((o, i) => { const was = doc.objects[i].stitch; return o.stitch.type === "satin" && was.type === "satin" ? { ...o, stitch: { ...o.stitch, swapRails: was.swapRails } } : o; }) };
      same(`q.192 mirrored (${axis}), from the same rail`, rails, ([x, y]) => (axis === "h" ? [2 * cx - x, y] : [x, 2 * cy - y]));
      check(Math.abs(sewn(now) / sewn(doc) - 1) < 0.02, `q.192 mirrored (${axis}), ${name}, as the window does it: whole (${sewn(now)} stitches, ${sewn(doc)})`);
    }
    }
    for (const k of [0.8, 1.3]) {
      const big = { ...doc, objects: doc.objects.map((o) => transformObject(o, scaleAbout(k, k, cx, cy))) };
      const ref = sewn({ ...plain, objects: plain.objects.map((o) => transformObject(o, scaleAbout(k, k, cx, cy))) });
      const share = sewn(big) / ref, was = sewn(doc) / sewn(plain);
      check(Math.abs(share - was) < 0.03, `q.192 at ${k}, ${name}: every row (${sewn(big)} stitches, ${ref} not optimised)`);
    }
    const only = (d: StitchDocument, had: StitchDocument) => { const ids = new Set(all(had)); return { ...d, objects: d.objects.filter((o) => !ids.has(o.id)) }; };
    // B140 (rev 2939): the copy of an optimised design is the design before «Ottimizza», its columns whole
    const copied = doc === opt ? plain : doc;
    const like = (what: string, now: StitchDocument, f: Move) => { const w = off(copied, now, f); check(w < 0.02, `${what}, ${name}: every stitch in its place${doc === opt ? ", as the design before (B140)" : ""} (${w.toFixed(3)} mm)`); };
    const pasted = only(after(doc, () => { copySelection(); pasteClipboard(true); }), doc);
    like("q.193 copied and pasted in place", pasted, (p) => p);
    useStore.setState({ doc, selection: all(doc) });
    copySelection();
    like("q.193 pasted 5 mm further", only(after(doc, () => pasteClipboard()), doc), ([x, y]) => [x + 5, y + 5]);
    const moved = { ...doc, objects: doc.objects.map((o) => transformObject(o, translateMat(37, -21))) };
    const imported = mergeImported({ ...empty, objects: [] }, moved).doc;
    same("q.193 imported into another design", imported, ([x, y]) => [x + 300 - cx, y + 200 - cy]);
    const read = readProject("a.nsd", nsdBytes(moved)).doc;
    same("q.194 moved, saved and opened again", read, ([x, y]) => [x + 37, y - 21]);
  }

  const mid = unionBoxes(opt.objects.map(objectBounds))!, [mx, my] = [mid.x + mid.w / 2, mid.y + mid.h / 2];
  const each = (d: StitchDocument, m: Mat, deg = 0) => ({ ...d, objects: d.objects.map((o) => transformObject(o, m, deg)) });
  // the design's box can change a little with its passages: the mirror's axis is the optimised one's, for both
  const byAxis = (d: StitchDocument, x: number) => ({ ...d, objects: mirrorObjects(d, all(d), "h").objects.map((o) => transformObject(o, translateMat(x, 0))) });
  const boxX = (d: StitchDocument) => { const b = unionBoxes(d.objects.map(objectBounds))!; return 2 * b.x + b.w; };
  for (const [what, a, b] of [
    ["moved", each(opt, translateMat(37, -21)), each(plain, translateMat(37, -21))],
    ["turned by 30°", each(opt, rotateAbout(30, mx, my), 30), each(plain, rotateAbout(30, mx, my), 30)],
    ["at 1.3", each(opt, scaleAbout(1.3, 1.3, mx, my)), each(plain, scaleAbout(1.3, 1.3, mx, my))],
    ["mirrored", byAxis(opt, 0), byAxis(plain, boxX(opt) - boxX(plain))],
  ] as [string, StitchDocument, StitchDocument][]) {
    const w = off(b, deoptimizeDesign(a), (p) => p);
    check(w < 0.03, `q.196 ${what}, then «De-ottimizza»: as the design not optimised ${what} (${w.toFixed(3)} mm)`);
  }

  // q.195: the versions before moved everything but the stretches
  const moved = each(opt, translateMat(10, 10));
  const broken = readProject("a.nsd", nsdBytes({ ...moved, objects: moved.objects.map((o, i) => (o.span ? { ...o, span: opt.objects[i].span } : o)) })).doc;
  check(sewn(broken) < sewn(opt) * 0.8, `q.195 saved broken by a version before: ${sewn(broken)} stitches of ${sewn(opt)}`);
  const again = optimised(broken);
  console.log(`     «Ottimizza» alone on it: ${again ? sewn(again) : "no change"}`);
  const whole = deoptimizeDesign(broken);
  check(off(plain, whole, ([x, y]) => [x + 10, y + 10]) < 0.02, `q.195 «De-ottimizza»: whole, where the design is now (rev 2651) (${sewn(whole)} stitches)`);
  const redone = optimised(whole)!;
  check(off(opt, redone, ([x, y]) => [x + 10, y + 10]) < 0.02, `q.195 optimised again: as the first time (${sewn(redone)} stitches)`);
  done("an optimised lettering, moved, copied, imported, saved");
})();
