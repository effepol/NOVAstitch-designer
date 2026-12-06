// The lettering «a rami», module 0's part (release 1.0; Architect, 06/12; standard in main with #266):
// r.1 every object of an embroidery lettering has text.letter (as unit.letter: from 1, one number for
//     the whole text, spaces and characters the font lacks don't count) and text.glyph (the glyph's
//     name); both are per letter (PER_MEMBER), so different values don't break the lettering;
// r.2 TextSpec.nova as in the standard (ends, link, manual with char and start and/or end, split);
// r.3 a hook for a module's section in the lettering's properties (slot «lettering», data-nova);
// r.4 settleTexts, members and the thread sync keep inside the lettering the link objects module k
//     adds with the same text.group;
// r.5 without module k the letterings are the same as today.

import { check, done } from "./testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import opentype from "opentype.js";
import { layoutText } from "../../lib/textLayout";
import {
  members,
  type ManualEnds,
  type TextNova,
  type TextSpec,
} from "../../lib/text";
import {
  sameTextSpec,
  setObjectsThread,
  settleTexts,
  syncTextThreads,
} from "../../lib/textSettle";
import type {
  EmbroideryFont,
  EmbroideryGlyph,
  OutlineFont,
} from "../../lib/fonts";
import type {
  DesignObject,
  SubPath,
  TextNova as TextNovaFromTypes,
} from "../../types";
import { registerSlot, slotEntries } from "./slots";
import { NovaSlot } from "./Slot";

const src = (...p: string[]) =>
  readFileSync(path.join(process.cwd(), "src", ...p), "utf8");
const box = (x: number, w: number, h: number): SubPath => ({
  closed: true,
  nodes: [{ p: [x, -h] }, { p: [x + w, -h] }, { p: [x + w, 0] }, { p: [x, 0] }],
});

// a fake embroidery font: A to Z (no lowercase); each glyph two objects, the second in the font's second colour
function fakeFont(): EmbroideryFont {
  const names = new Set("ABCDEFGHIJKLMNOPQRSTUVWXYZ".split(""));
  const obj = (id: string, x: number): DesignObject => ({
    id,
    name: id,
    thread: "t",
    visible: true,
    locked: false,
    paths: [box(x, 2, 10)],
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
  });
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
    colors: ["#000000", "#ff0000"],
    names,
    variant: "ltr",
    variants: ["ltr"],
    reversible: true,
    namesOf: () => names,
    glyph: async (name: string): Promise<EmbroideryGlyph> => ({
      name,
      objects: [obj(name + "1", 0), obj(name + "2", 2)],
      colors: [0, 1],
      width: 4,
      minX: 0,
    }),
  };
}

const spec = (p: Partial<TextSpec> = {}): TextSpec => ({
  group: "g",
  content: "AB",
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
  palette: ["t", "u"],
  ...p,
});

const font = fakeFont();

(async () => {
  // r.1 letter and glyph on every object
  {
    const objs = await layoutText(spec({ content: "Ab C\nDE" }), font);
    // "b" is not in the font, the space and the line break don't count: A=1, C=2, D=3, E=4
    const got = objs.map((o) => `${o.text!.letter}:${o.text!.glyph}`).join(" ");
    check(
      got === "1:A 1:A 2:C 2:C 3:D 3:D 4:E 4:E",
      `r.1 every object has its letter's number (from 1, spaces and missing characters not counted) and glyph (${got})`,
    );
    check(
      objs.every(
        (o) => o.text!.role === "glyph" && o.text!.colorIndex !== undefined,
      ),
      "r.1 role and colour index as before",
    );
    check(
      new Set(objs.map((o) => o.text!.group)).size === 1,
      "r.1 one lettering",
    );
    // a spec taken from a letter (as the panel does) carries that letter's number: laid out again, each letter has its own
    const again = await layoutText(
      { ...objs[5].text!, role: undefined, colorIndex: undefined },
      font,
    );
    check(
      again.map((o) => o.text!.letter).join() === "1,1,2,2,3,3,4,4" &&
        again.map((o) => o.text!.glyph).join("") === "AACCDDEE",
      "r.1 a spec taken from one letter: the layout numbers the letters again",
    );
    // per letter: different values don't break the lettering
    check(
      sameTextSpec(objs[0].text!, objs[7].text!),
      "r.1 letter and glyph are per letter (sameTextSpec)",
    );
    check(
      !sameTextSpec(objs[0].text!, { ...objs[7].text!, size: 11 }),
      "r.1 the other fields still count",
    );
    const doc = { objects: objs };
    check(
      settleTexts(doc) === doc &&
        settleTexts(doc, { objects: objs.map((o) => ({ ...o })) }) === doc,
      "r.1 a lettering with letters 1–4 stays a lettering (settleTexts)",
    );
    check(
      syncTextThreads(objs).objects === objs,
      "r.1 threads in sync: nothing changes",
    );
    check(
      src("lib/textSettle.ts").includes(
        'const PER_MEMBER = new Set(["role", "colorIndex", "fontFill", "letter", "glyph"])',
      ),
      "r.1 PER_MEMBER has letter and glyph",
    );
    // the panel's spec cache leaves them out too (one key per lettering, not per letter)
    check(
      /delete rest\.letter;\s*\n\s*delete rest\.glyph;/.test(
        src("lib/textOps.ts"),
      ),
      "r.1 specKey leaves letter and glyph out",
    );
  }

  // r.1 outline fonts: one object per role for the whole lettering, no letter or glyph
  {
    const glyph = (name: string, unicode: number | undefined, w: number) => {
      const p = new opentype.Path();
      if (unicode !== undefined) {
        p.moveTo(0, 0);
        p.lineTo(w * 0.8, 0);
        p.lineTo(w * 0.8, 700);
        p.lineTo(0, 700);
        p.close();
      }
      return new opentype.Glyph({ name, unicode, advanceWidth: w, path: p });
    };
    const ot = opentype.parse(
      new opentype.Font({
        familyName: "T",
        styleName: "R",
        unitsPerEm: 1000,
        ascender: 800,
        descender: -200,
        glyphs: [
          glyph(".notdef", undefined, 500),
          glyph("A", 65, 600),
          glyph("B", 66, 600),
        ],
      }).toArrayBuffer(),
    );
    const outline: OutlineFont = { kind: "outline", key: "ttf:test", font: ot };
    const objs = await layoutText(
      spec({
        font: "ttf:test",
        content: "AB",
        style: "fillBorder",
        palette: undefined,
      }),
      outline,
    );
    check(
      objs.length === 2 &&
        objs.every(
          (o) => o.text!.letter === undefined && o.text!.glyph === undefined,
        ),
      `r.1 outline fonts: no letter or glyph (${objs.map((o) => o.text!.role)})`,
    );
    const stale = await layoutText(
      spec({
        font: "ttf:test",
        content: "AB",
        style: "fillBorder",
        palette: undefined,
        letter: 3,
        glyph: "B",
      }),
      outline,
    );
    check(
      stale.every(
        (o) => o.text!.letter === undefined && o.text!.glyph === undefined,
      ),
      "r.1 outline fonts: a stale letter or glyph in the spec is not copied",
    );
  }

  // r.2 the nova field, as in the standard
  {
    const manual: Record<string, ManualEnds> = {
      "1": { char: "A", start: { piece: 0, t: 0.25 } },
      "2": { char: "C", end: { piece: 1, t: 1 } },
      "3": { char: "D", start: { piece: 0, t: 0 }, end: { piece: 2, t: 0.5 } },
    };
    const nova: TextNova = { ends: "near", link: "join", manual, split: true };
    const typed: TextNovaFromTypes = nova;
    const s = spec({ nova: typed });
    const objs = await layoutText(s, font);
    check(
      objs.every((o) => o.text!.nova === nova),
      "r.2 nova is the same on every object of the lettering",
    );
    check(
      settleTexts({ objects: objs }).objects === objs,
      "r.2 a lettering with nova stays one",
    );
    const text = src("lib/text.ts");
    check(
      /ends\?: "font" \| "near" \| "far";/.test(text) &&
        /link\?: "trim" \| "jump" \| "join";/.test(text) &&
        /manual\?: Record<string, ManualEnds>;/.test(text) &&
        /split\?: boolean;/.test(text),
      "r.2 TextNova: ends, link, manual, split (all optional)",
    );
    check(
      /export type ManualEnds = \{ char: string \} & \(\{ start: LetterPoint; end\?: LetterPoint \} \| \{ start\?: LetterPoint; end: LetterPoint \}\);/.test(
        text,
      ),
      "r.2 manual: char required, start and end optional, at least one of the two",
    );
    check(
      /nova\?: TextNova;/.test(text) &&
        /letter\?: number;/.test(text) &&
        /glyph\?: string;/.test(text),
      "r.2 TextSpec has letter, glyph and nova",
    );
    check(
      /export type \{ LetterPoint, ManualEnds, TextNova \} from "\.\/lib\/text";/.test(
        src("types.ts"),
      ),
      "r.2 types.ts gives the types to the modules",
    );
    // @ts-expect-error a manual entry needs the character
    const noChar: ManualEnds = { start: { piece: 0, t: 0 } };
    // @ts-expect-error … and a start or an end
    const nothing: ManualEnds = { char: "A" };
    (void noChar, void nothing);
    check(
      true,
      "r.2 the types refuse a manual entry without char or without start and end (typecheck)",
    );
  }

  // r.3 a module's section in the lettering's properties
  {
    const lettering = src("components/Lettering.tsx");
    check(
      /<NovaSlot name="lettering" props=\{\{ group, spec, objects: groupObjects, embroidery: !outline \}\} \/>\s*\n\s*\{!outline && <FontSection/.test(
        lettering,
      ),
      "r.3 the slot «lettering» sits after Stitches, before the font's section",
    );
    check(
      slotEntries("lettering").length === 0,
      "r.3 nothing registered: no section",
    );
    const objs = await layoutText(spec(), font);
    const props = {
      group: "g",
      spec: objs[0].text!,
      objects: objs,
      embroidery: true,
    };
    check(
      renderToStaticMarkup(
        createElement(NovaSlot<"lettering">, { name: "lettering", props }),
      ) === "",
      "r.3 nothing registered: the properties as today",
    );
    let seen: typeof props | null = null;
    const off = registerSlot({
      id: "k.rami",
      module: "k",
      slot: "lettering",
      Component: (p) => {
        seen = p;
        return createElement(
          "p",
          null,
          `letters ${new Set(p.objects.map((o) => o.text?.letter)).size}`,
        );
      },
    });
    const html = renderToStaticMarkup(
      createElement(NovaSlot<"lettering">, { name: "lettering", props }),
    );
    check(
      html ===
        '<div data-nova="k" data-nova-slot="lettering"><p>letters 2</p></div>',
      `r.3 a module's section, in a box marked data-nova (${html})`,
    );
    check(
      seen !== null &&
        (seen as typeof props).group === "g" &&
        (seen as typeof props).embroidery,
      "r.3 the section gets the lettering, its spec, its objects and the font's kind",
    );
    off();
    check(slotEntries("lettering").length === 0, "r.3 removed");
  }

  // r.4 the link objects module k adds with the same text.group stay in the lettering
  {
    const objs = await layoutText(spec({ content: "AB" }), font);
    // module k: a run under the satin it lies beside, made from that object (its spec, thread and letter); one more
    // between the letters, after letter 1's last object; and one with no letter or glyph at all
    const run = (
      from: DesignObject,
      id: string,
      text: TextSpec = from.text!,
    ): DesignObject => ({
      ...from,
      id,
      name: from.name + " · link",
      paths: [{ closed: false, nodes: [{ p: [0, 0] }, { p: [1, 0] }] }],
      stitch: {
        type: "running",
        length: 2,
        tolerance: 0.2,
        repeats: 0,
        beanRepeats: 0,
        method: "running",
      } as unknown as DesignObject["stitch"],
      text,
    });
    const { letter: _l, glyph: _g, ...bare } = objs[2].text!;
    (void _l, void _g);
    const withLinks = [
      objs[0],
      run(objs[0], "k1"),
      objs[1],
      run(objs[1], "k2"),
      objs[2],
      run(objs[2], "k3", bare),
      objs[3],
    ];
    const doc = { objects: withLinks };
    check(
      members(withLinks, "g").length === 7,
      "r.4 members: the link objects are in the lettering",
    );
    check(
      settleTexts(doc) === doc,
      "r.4 settleTexts keeps the lettering (links with or without letter and glyph)",
    );
    check(
      settleTexts(doc, { objects: objs }) === doc,
      "r.4 … also as a change from the lettering without links",
    );
    check(
      syncTextThreads(withLinks).objects === withLinks,
      "r.4 threads in sync: the lettering keeps its threads",
    );
    // a thread chosen for one colour: the links of that colour take it too, the lettering stays one
    const red = setObjectsThread(withLinks, [objs[1].id], "v");
    const after = syncTextThreads(red);
    check(
      after.shapes === 0 && after.objects.every((o) => o.text?.group === "g"),
      "r.4 a colour changed: still one lettering",
    );
    check(
      red
        .filter((o) => o.thread === "v")
        .map((o) => o.id)
        .join() === [objs[1].id, "k2", objs[3].id].join(),
      "r.4 … the link sewn in that colour takes the thread too",
    );
    // a link that really differs from the lettering (another size) still makes the lettering plain shapes, as any letter
    const off = {
      objects: [
        ...withLinks.slice(0, 6),
        run(objs[3], "k4", { ...objs[3].text!, size: 12 }),
        objs[3],
      ],
    };
    check(
      settleTexts(off).objects.every((o) => !o.text),
      "r.4 a member with another placement still breaks the lettering (as today)",
    );
  }

  // r.5 without module k the letterings are the same as today: only the two fields more
  {
    const s = spec({ content: "AB A" });
    const objs = await layoutText(s, font);
    const stripped = objs.map((o) => {
      const { letter: _l, glyph: _g, ...t } = o.text!;
      (void _l, void _g);
      return t;
    });
    check(
      stripped.every(
        (t, i) =>
          JSON.stringify(t) ===
          JSON.stringify({ ...s, role: "glyph", colorIndex: i % 2 }),
      ),
      "r.5 the spec on every object is today's, letter and glyph aside",
    );
    const stale = await layoutText({ ...s, letter: 9, glyph: "Z" }, font);
    check(
      JSON.stringify(
        stale.map((o) => [o.paths, o.stitch, o.thread, o.text]),
      ) ===
        JSON.stringify(objs.map((o) => [o.paths, o.stitch, o.thread, o.text])),
      "r.5 a spec carrying a letter's fields lays out the same",
    );
    check(
      slotEntries("lettering").length === 0,
      "r.5 no module section registered",
    );
  }

  done("lettering «a rami»");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
