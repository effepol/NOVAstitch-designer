// Lettering passes (registerTextPass; Architect, 06/12, for module k's lettering «a rami»):
// p.1 the pass runs inside generateText, after the layout, on one lettering's objects: it gets the spec
//     and the objects (text.letter and text.glyph already set) and returns the objects; it may be async;
// p.2 every path that lays out a lettering goes through it (drawing, typing, regenerating, batch export,
//     the font editor's preview): no other call of layoutText;
// p.3 the same lettering gives the same result, and the edit stays one Undo step (the pass runs before
//     the one commit of the edit);
// p.4 nothing registered: the letterings are the same as today;
// p.5 a pass that fails doesn't break the lettering: the objects without it, a warning in the console.

import { check, done } from "./testkit";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { layoutLettering, type TextSpec } from "../../lib/text";
import { layoutText } from "../../lib/textLayout";
import type { EmbroideryFont, EmbroideryGlyph } from "../../lib/fonts";
import type { DesignObject } from "../../types";
import { registerTextPass, runTextPasses, textPasses } from "./textPasses";

const src = (...p: string[]) =>
  readFileSync(path.join(process.cwd(), "src", ...p), "utf8");

// a fake embroidery font, A to Z: each glyph one 4 mm box
function fakeFont(): EmbroideryFont {
  const names = new Set("ABCDEFGHIJKLMNOPQRSTUVWXYZ".split(""));
  return {
    kind: "embroidery",
    key: "emb:test",
    name: "Test",
    size: 10,
    minScale: 1,
    maxScale: 1,
    leading: 15,
    space: 3,
    advDefault: null,
    adv: {},
    kerning: {},
    letterCase: "",
    defaultGlyph: "�",
    direction: "ltr",
    colors: ["#000000"],
    names,
    variant: "ltr",
    variants: ["ltr"],
    reversible: true,
    namesOf: () => names,
    glyph: async (name: string): Promise<EmbroideryGlyph> => ({
      name,
      objects: [
        {
          id: name,
          name,
          thread: "t",
          visible: true,
          locked: false,
          paths: [
            {
              closed: true,
              nodes: [
                { p: [0, -10] },
                { p: [4, -10] },
                { p: [4, 0] },
                { p: [0, 0] },
              ],
            },
          ],
          stitch: {
            type: "running",
            length: 2.5,
            tolerance: 0.2,
            repeats: 0,
            beanRepeats: 0,
            method: "running",
          } as unknown as DesignObject["stitch"],
          trimAfter: false,
          stopAfter: false,
        },
      ],
      colors: [0],
      width: 4,
      minX: 0,
    }),
  };
}
const font = fakeFont();
const spec: TextSpec = {
  group: "g",
  content: "AB C",
  font: "emb:test",
  size: 10,
  letterSpacing: 0,
  lineSpacing: 1,
  align: "left",
  arc: 0,
  rotation: 0,
  anchor: [0, 0],
  style: "fill",
  borderWidth: 1,
  fillAngle: 45,
  thread: "t",
  borderThread: "t",
};
// ids are new on every layout: compare everything else
const shape = (objs: DesignObject[]) =>
  JSON.stringify(objs.map(({ id: _id, ...o }) => o));

(async () => {
  // p.4 nothing registered: as today
  check(textPasses().length === 0, "p.4 no pass registered");
  const today = await layoutText(spec, font);
  const now = await layoutLettering(spec, font);
  check(
    shape(now) === shape(today),
    "p.4 nothing registered: the lettering is the same as the layout alone",
  );
  const objs = await layoutText(spec, font);
  check(
    (await runTextPasses(spec, objs)) === objs,
    "p.4 …the very same objects, untouched",
  );

  // p.1 a pass: spec and objects in, objects out (a link run after each letter, from that letter)
  let seen: { spec: TextSpec; letters: string; before?: number } | null = null;
  const off = registerTextPass({
    id: "test.links",
    module: "test",
    pass(s, list, ctx) {
      seen = {
        spec: s,
        letters: list.map((o) => `${o.text?.letter}${o.text?.glyph}`).join(" "),
        before: ctx.before?.length,
      };
      return list.flatMap((o) => [
        o,
        { ...o, id: `${o.id}-a`, name: `${o.name} · link` },
      ]);
    },
  });
  const linked = await layoutLettering(spec, font);
  check(
    seen !== null &&
      (seen as { spec: TextSpec }).spec.content === "AB C" &&
      (seen as { letters: string }).letters === "1A 2B 3C",
    `p.1 the pass gets the spec and the objects with text.letter and text.glyph (${(seen as { letters?: string } | null)?.letters})`,
  );
  check(
    linked.length === 6 &&
      linked[1].id === `${linked[0].id}-a` &&
      linked[1].text?.letter === 1,
    "p.1 its objects are the lettering's",
  );
  check(
    (seen as { before?: number } | null)?.before === undefined,
    "p.1 a new lettering: no `before`",
  );
  await layoutLettering(spec, font, linked);
  check(
    (seen as { before?: number } | null)?.before === 6,
    "p.1 an edit: `before` is the lettering as it was",
  );

  // p.1 async, and in order (lower order first)
  const order: string[] = [];
  const offLate = registerTextPass({
    id: "test.late",
    module: "test",
    order: 10,
    pass: async (_s, list) => (order.push("late"), list.slice(0, 4)),
  });
  const offEarly = registerTextPass({
    id: "test.early",
    module: "test",
    order: -1,
    pass: (_s, list) => (order.push("early"), list),
  });
  const three = await layoutLettering(spec, font);
  check(
    order.join() === "early,late" && three.length === 4,
    `p.1 passes in order, async ones too (${order.join()}, ${three.length})`,
  );
  offLate();
  offEarly();

  // p.3 the same lettering, the same result
  const a = await layoutLettering(spec, font);
  const b = await layoutLettering(spec, font);
  check(shape(a) === shape(b), "p.3 the same spec: the same objects");

  // p.6 (Architect, 06/12) `before`: what a pass draws from it goes into the objects' spec; then, without
  // `before` (preview, regenerating, a .nsd opened), the same spec gives the same objects
  {
    type Nova = { manual?: Record<string, { char: string; start: { piece: number; t: number } }> };
    const offMoved = registerTextPass({
      id: "test.manual",
      module: "test",
      pass(s, list, ctx) {
        // a choice by hand follows its letter: from `before` (by glyph) onto the new numbers, into the spec
        let manual = (s.nova as Nova | undefined)?.manual ?? {};
        if (ctx.before) {
          const had = Object.values(
            ((ctx.before[0]?.text?.nova as Nova | undefined)?.manual ??
              {}) as NonNullable<Nova["manual"]>,
          ).map((m) => m.char);
          manual = Object.fromEntries(
            list
              .filter((o) => had.includes(o.text?.glyph ?? ""))
              .map((o) => [String(o.text!.letter), { char: o.text!.glyph!, start: { piece: 0, t: 0.5 } }]),
          );
        }
        const nova = { ...(s.nova ?? {}), manual } as TextSpec["nova"];
        // the objects carry the spec with the choices; a mark per chosen letter shows them in the geometry
        return list.map((o) => ({
          ...o,
          text: { ...o.text!, nova },
          name: manual[String(o.text!.letter)] ? `${o.name} *` : o.name,
        }));
      },
    });
    const first = await layoutLettering(
      { ...spec, content: "ABC", nova: { manual: { "2": { char: "B", start: { piece: 0, t: 0.5 } } } } },
      font,
    );
    // the text changes: «XABC», the B is letter 3 now
    const edited = await layoutLettering(
      {
        ...first[0].text!,
        content: "XABC",
        letter: undefined,
        glyph: undefined,
        role: undefined,
        colorIndex: undefined,
      },
      font,
      first,
    );
    const kept = edited[0].text!;
    check(
      JSON.stringify((kept.nova as Nova).manual) ===
        JSON.stringify({ "3": { char: "B", start: { piece: 0, t: 0.5 } } }) &&
        edited.every(
          (o) => JSON.stringify(o.text!.nova) === JSON.stringify(kept.nova),
        ),
      "p.6 the choice follows its letter, in the spec of every object",
    );
    const again = await layoutLettering(
      {
        ...kept,
        letter: undefined,
        glyph: undefined,
        role: undefined,
        colorIndex: undefined,
      },
      font,
    );
    check(
      shape(again) === shape(edited),
      "p.6 the same spec without `before`: the same objects",
    );
    offMoved();
  }

  // p.5 a pass that fails: skipped, the rest kept, a warning
  const warned: string[] = [];
  const warn = console.warn;
  console.warn = (...args: unknown[]) => void warned.push(String(args[0]));
  const offBad = registerTextPass({
    id: "test.bad",
    module: "test",
    order: 5,
    pass: () => {
      throw new Error("boom");
    },
  });
  const offOdd = registerTextPass({
    id: "test.odd",
    module: "test",
    order: 6,
    pass: () => "nothing" as unknown as DesignObject[],
  });
  const offSlow = registerTextPass({
    id: "test.reject",
    module: "test",
    order: 7,
    pass: async () => Promise.reject(new Error("later")),
  });
  const kept = await layoutLettering(spec, font);
  console.warn = warn;
  check(
    shape(kept) === shape(linked),
    "p.5 a failing pass: the lettering as without it (the other passes kept)",
  );
  check(
    warned.length === 3 &&
      warned.every((w) =>
        /text pass "test\.(bad|odd|reject)" \(module "test"\) failed/.test(w),
      ),
    `p.5 a warning in the console for each (${warned.length})`,
  );
  offBad();
  offOdd();
  offSlow();
  off();
  check(
    textPasses().length === 0 &&
      shape(await layoutLettering(spec, font)) === shape(today),
    "p.4 removed: as today again",
  );
  check(
    (() => {
      const offXY = registerTextPass({
        id: "x.y",
        module: "x",
        pass: (_s, l) => l,
      });
      try {
        registerTextPass({ id: "x.y", module: "x", pass: (_s, l) => l });
        return false;
      } catch {
        return true;
      } finally {
        offXY();
      }
    })() && textPasses().length === 0,
    "the same id twice is refused",
  );

  // p.2 every path: generateText goes through the passes, nothing else calls layoutText
  const text = src("lib/text.ts");
  check(
    /export async function generateText\(spec: TextSpec, before\?: readonly DesignObject\[\]\): Promise<DesignObject\[\]> \{\s*return layoutLettering\(spec, await loadFont\(spec\.font\), before\);/.test(
      text,
    ),
    "p.2 generateText = layout, then the passes",
  );
  check(
    /const objects = await layoutText\(spec, font, letters\);\s*return runTextPasses\(spec, objects, \{/.test(
      text,
    ),
    "p.2 layoutLettering runs the passes on the layout",
  );
  const files = (dir: string): string[] =>
    readdirSync(dir).flatMap((n) =>
      statSync(path.join(dir, n)).isDirectory()
        ? files(path.join(dir, n))
        : /\.tsx?$/.test(n) && !/\.test\.tsx?$/.test(n)
          ? [path.join(dir, n)]
          : [],
    );
  const callers = files(path.join(process.cwd(), "src"))
    .filter((f) => /\blayoutText\(/.test(readFileSync(f, "utf8")))
    .map((f) =>
      path.relative(path.join(process.cwd(), "src"), f).replace(/\\/g, "/"),
    )
    .sort();
  // the shapes shown while a lettering is being edited (module q, B69: only the shape of the letters, no stitches): laid
  // out without the passes, and never in the design
  // the author's letters (module 0, B152, authorLetters.ts authorsLetters): the letters as the font has them, before any
  // pass, are the very thing asked for; they are given to the path optimizer, which weighs them
  // a font's picture in the font window (module q, rev 2632, fontPictures.ts): «Anna» as the font has it, never in the design
  check(
    callers.join() === "lib/text.ts,lib/textLayout.ts,nova/core/writing.ts,nova/font-creator/authorLetters.ts,nova/font-creator/fontPictures.ts",
    `p.2 layoutText is called only by layoutLettering, for the shapes shown while writing, for the author's letters and for a font's picture (${callers.join(", ")})`,
  );
  check(
    !/\b(commit|liveUpdate|setDoc|checkpoint)\(|\bset(State)?\(\{/.test(src("nova/core/writing.ts")),
    "p.2 the shapes shown while writing never enter the design",
  );
  check(
    /layoutLettering\(\s*\n\s*\{ group: "preview"/.test(
      src("components/LetteringTools.tsx"),
    ),
    "p.2 the font editor's preview through the passes too",
  );
  // p.3 an edit: the passes run before its one commit (one Undo step), with the lettering as it was
  const ops = src("lib/textOps.ts");
  const edit = ops.slice(
    ops.indexOf("async function layoutEdit("),
    ops.indexOf("export async function createLettering"),
  );
  check(
    // quickText (module q, B124): generateText with the letters as the font sews them, their passes included
    edit.indexOf("quickText(spec, before)") > 0 &&
      /function quickText\([^]*?return generateText\(quick, before\);/.test(ops) &&
      edit.indexOf("quickText(spec, before)") <
        edit.indexOf("s.commit(apply)") &&
      (edit.match(/s\.commit\(/g) ?? []).length === 1,
    "p.3 an edit: generated (passes included) before its one commit",
  );

  done("passi delle scritte");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
