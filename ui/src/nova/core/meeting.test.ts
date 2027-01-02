// Module q (B124): the lettering is in the design at once as its font sews it; where its letters meet best comes after.
//   q.220 at once, then better: the same design as laid out whole, no Undo step of its own, the selection stays
//   q.221 a click does not wait for it; who takes the design away does
//   q.222 Undo and Redo find the better one in every step that has the lettering
//   q.223 moved, or copied, meanwhile: that one too
//   q.224 slow or fast, the same stitches
//   q.225 a worker that never answers: Save goes on, with the lettering as the font sews it
// Uso: npm run test:match -- core/meeting

import { readFileSync } from "node:fs";
import path from "node:path";
import { check, done } from "./testkit";
import { useStore } from "../../store";
import { createTextAt, finishWriting, textSpec, updateText } from "../../lib/textOps";
import { generateText } from "../../lib/text";
import { finishFirst, mustWait, unfinished } from "./pendingWork";
import { meeting } from "./meeting";
import { lettersNotJoined, registerTextPass } from "./textPasses";
import { wireAppEngine } from "../font-creator/fontkit";
import { authorsPass } from "../font-creator/authorLetters";
import { joinHere, joinRunner } from "../font-creator/recipe/joinRun";
import { withJoins } from "../font-creator/recipe/joinsKit";
import { loadFont, type EmbroideryFont } from "../../lib/fonts";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { OUR, serveOurFonts } from "../font-creator/ourFonts"; // module w (B48): our fonts in place of the Ink/Stitch ones

const g = globalThis as unknown as { fetch: (u: string) => Promise<Response> };
const f0 = g.fetch;
g.fetch = async (u: string) => (String(u).startsWith("/") ? new Response(readFileSync(path.join(process.cwd(), "public", u))) : f0(u));
serveOurFonts();
const same = (what: string, got: unknown, want: unknown) => {
  const [a, b] = [JSON.stringify(got), JSON.stringify(want)];
  check(a === b, a === b ? what : `${what}: ${a?.slice(0, 300)} instead of ${b?.slice(0, 300)}`);
};
const S = () => useStore.getState();
const FONT = OUR.base;
const of = (d: StitchDocument, group: string) => d.objects.filter((o) => o.text?.group === group);
/** What is sewn: ids apart, to a thousandth of a millimetre. */
const sewn = (objs: DesignObject[]) => JSON.stringify(objs.map(({ id: _i, visitOf: _v, text: _t, name: _n, ...o }) => (void _i, void _v, void _t, void _n, o)), (_k, v) => (typeof v === "number" ? Math.round(v * 1e3) / 1e3 + 0 : v));

(async () => {
  await wireAppEngine();
  registerTextPass({ id: "k.rami", module: "k", pass: (spec, objects, ctx) => authorsPass(spec, objects, ctx) });

  // a font meets better only with its letters' routes (B152): the three used here get them
  const font = (await loadFont(FONT)) as EmbroideryFont;
  withJoins((await Promise.all([..."Hoe"].map((ch) => font.glyph(ch)))).map((x) => x!));

  // --- q.220
  const past = S().past.length;
  const group = await createTextAt([10, 40], "Ho", { font: FONT });
  const rough = of(S().doc, group);
  const spec = textSpec(group)!;
  const plain = { ...spec, role: undefined, colorIndex: undefined };
  lettersNotJoined.add(plain);
  // asked before anything else is laid out: that would give the better one the time to be ready
  same("q.220 at once, while the better one is worked out", meeting(), true);
  // --- q.221
  same("q.221 a click does not wait, a save does", [mustWait(), unfinished()], [false, true]);
  same("q.221 …nor is it waited for where only the writing matters", [await finishFirst(false), meeting()], [true, true]);
  same("q.220 at once: as the font sews it", sewn(rough) === sewn(await generateText(plain)), true);
  await finishFirst();
  const best = of(S().doc, group);
  check(sewn(best) !== sewn(rough), "q.220 then better");
  same("q.220 …as laid out whole", sewn(best) === sewn(await generateText({ ...spec, role: undefined, colorIndex: undefined })), true);
  same("q.220 …one step in all, all selected, nothing left to do", [S().past.length, best.every((o) => S().selection.includes(o.id)), S().selection.length === best.length, unfinished()], [past + 1, true, true, false]);

  // --- q.222: written on in a step of its own, then undone
  void updateText(group, { content: "Hoe" });
  await finishWriting();
  await finishFirst();
  const three = sewn(of(S().doc, group));
  S().undo();
  same("q.222 undone: the better one of before", [textSpec(group)?.content, sewn(of(S().doc, group)) === sewn(best)], ["Ho", true]);
  S().redo();
  same("q.222 done again", [textSpec(group)?.content, sewn(of(S().doc, group)) === three], ["Hoe", true]);
  // another step while it is worked out: the step before has the better one too
  void updateText(group, { content: "Ho" });
  await finishWriting();
  S().commit((d) => ({ ...d, name: "x" }));
  check(meeting(), "q.222 an edit in the middle");
  await finishFirst();
  S().undo();
  same("q.222 …the step before it", [S().doc.name !== "x", sewn(of(S().doc, group)) === sewn(best)], [true, true]);

  // --- q.223
  const moved = (o: DesignObject, d: Vec2, name = o.text!.group): DesignObject => {
    const by = (p: Vec2): Vec2 => [p[0] + d[0], p[1] + d[1]];
    return { ...o, ...(o.start ? { start: by(o.start) } : {}), ...(o.end ? { end: by(o.end) } : {}), ...(o.span ? { span: { ...o.span, from: by(o.span.from), to: by(o.span.to) } } : {}), paths: o.paths.map((sp) => ({ ...sp, nodes: sp.nodes.map((n) => ({ ...n, p: by(n.p), ...(n.i ? { i: by(n.i) } : {}), ...(n.o ? { o: by(n.o) } : {}) })) })), text: { ...o.text!, group: name, anchor: by(o.text!.anchor) } };
  };
  void updateText(group, { content: "Hoe" });
  await finishWriting();
  S().commit((d) => ({ ...d, objects: [...d.objects.map((o) => (o.text?.group === group ? moved(o, [20, 0]) : o)), ...of(d, group).map((o) => ({ ...moved(o, [0, 40], "copy"), id: `c${o.id}` }))] }));
  await finishFirst();
  const [one, two] = [of(S().doc, group), of(S().doc, "copy")];
  same("q.223 moved: the better one, where it was moved", [one[0].text!.anchor, sewn(one.map((o) => moved(o, [-20, 0]))) === three], [[30, 40], true]);
  same("q.223 the copy too", [two[0]?.text!.anchor, sewn(two.map((o) => moved(o, [0, -40]))) === three], [[10, 80], true]);

  // --- q.224: letter by letter, each finished, or all at once
  const slow = await createTextAt([10, 40], "H", { font: FONT });
  for (const content of ["Ho", "Hoe"]) {
    void updateText(slow, { content }, true);
    await finishWriting();
    await finishFirst();
  }
  same("q.224 the same stitches", sewn(of(S().doc, slow)) === three, true);

  // --- q.225
  let closed = 0;
  joinHere(joinRunner(() => ({ onmessage: null, onerror: null, postMessage: () => {}, terminate: () => void closed++ }), 200));
  // a word with no thread over the sewing for more than 1 mm: that is taken away with no worker too (rev 2908, 2931)
  const mute = await createTextAt([10, 80], "oe", { font: FONT });
  const asSewn = sewn(of(S().doc, mute));
  same("q.225 a save would wait", [meeting(), unfinished()], [true, true]);
  same("q.225 …and goes on, the lettering as it was, the worker closed", [await finishFirst(), sewn(of(S().doc, mute)) === asSewn, meeting(), closed], [true, true, false, 1]);
  joinHere();

  done("meeting");
})();
