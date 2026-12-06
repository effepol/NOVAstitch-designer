// Module p, phase 2, letterings, through the window's side of the bridge as the model calls them: the
// fonts (bundled, downloads, the user's), a new lettering where the model says, its text, font, height and
// spacings changed. Each change is one Undo step and Undo gives the design back; refusals (a font that is
// not there, a height out of range, a text with no letters, a locked lettering) change nothing.
// The letters come from a test generator (one square per letter), as module 0's own test: the engine's
// worker is not in Node; the program uses the Lettering panel's generateText.

import { check, done } from "../core/testkit";
import { emptyDoc, useStore } from "../../store";
import { defaultStitch } from "../../lib/geometry";
import { DEFAULT_FONT, type FontEntry, type LoadedFont } from "../../lib/fonts";
import type { DesignObject, StitchDocument } from "../../types";
import { installFilumCommands } from "../core/filumCommands";
import { blankObject, shapeToolObject } from "../core/filumObjects";
import { setLanguage } from "../core/i18n";
import { installTextCommands, type TextDeps } from "../core/textCommands";
import { handleRequest, type Gate, type WindowReply } from "./bridge";
import { installTools } from "./install";
import { listFonts } from "./tools/text";

const FONTS: Record<string, unknown> = {
  [DEFAULT_FONT]: { kind: "embroidery", name: "Amitaclo", colors: ["#000000"] },
  "ttf:/fonts/Nunito-Variable.ttf": { kind: "outline", key: "ttf:/fonts/Nunito-Variable.ttf" },
};
let n = 0;
const deps: TextDeps = {
  async font(key) {
    await new Promise((r) => setTimeout(r, 1));
    if (!FONTS[key]) throw new Error(`no font ${key}`);
    return FONTS[key] as LoadedFont;
  },
  async generate(spec) {
    await new Promise((r) => setTimeout(r, 1));
    if (spec.content.includes("§")) return [];
    const d = emptyDoc();
    return [...spec.content.replace(/\s/g, "")].map((c, i) => {
      const x = spec.anchor[0] + i * spec.size + (spec.letterSpacing ?? 0) * i;
      const path = shapeToolObject("rect", { x, y: spec.anchor[1] - spec.size, w: spec.size * 0.8, h: spec.size }, { kind: "rect", radius: 0, sides: 4, inner: 0.5 }).path;
      return { ...blankObject(d, [path], defaultStitch("fill"), c, spec.thread, `L${n++}`), text: { ...spec } } as DesignObject;
    });
  },
};

async function main() {
  setLanguage("it");
  installFilumCommands();
  installTextCommands(deps);
  installTools();

  const gate: Gate = { switchOn: () => true, askConsent: async () => true, dragging: () => false };
  let id = 0;
  const call = (tool: string, args: Record<string, unknown> = {}) => handleRequest({ id: ++id, tool, args }, gate);
  const result = (r: WindowReply) => (r.ok ? (r.result as Record<string, any>) : null);
  const refused = (r: WindowReply, code: string, field?: string) => !r.ok && r.code === code && r.reason.length > 0 && (field === undefined || r.field === field);
  const S = () => useStore.getState();

  const d0 = { ...emptyDoc(), threads: [{ id: "t1", name: "Rosso", color: "#cc0000", brand: "", code: "" }] } as StitchDocument;
  S().setDoc(d0, { history: false });
  S().set({ past: [], future: [], selection: [] });
  const json = () => JSON.stringify(S().doc);
  const first = json();

  // the fonts
  const entry = (key: string, name: string, more: Partial<FontEntry> = {}) => ({ key, name, kind: "embroidery", ...more }) as FontEntry;
  const fonts = (await listFonts({
    embroidery: async () => [entry(DEFAULT_FONT, "Amitaclo"), entry("emb:dl", "Scaricato", { source: "download", installed: false } as Partial<FontEntry>)],
    imported: async () => [entry("ttf:/mio.ttf", "Mio", { kind: "outline" })],
  })).fonts as { key: string; from: string; usable: boolean }[];
  check(fonts.some((f) => f.key === DEFAULT_FONT && f.from === "bundled" && f.usable), "list_fonts: the program's fonts");
  check(fonts.some((f) => f.key === "emb:dl" && f.from === "download" && !f.usable), "  a download not installed: not usable yet");
  check(fonts.some((f) => f.key === "ttf:/mio.ttf" && f.from === "user"), "  the user's fonts");

  // a new lettering
  let r = await call("add_text", { text: "LOGO", height: 10, position: [50, 40] });
  const l = result(r)!;
  check(r.ok && l.objects.length === 4 && l.text === "LOGO" && l.font === DEFAULT_FONT && l.height === 10 && S().past.length === 1, "add_text: four letters, the default font, one Undo step");
  check(S().selection.join() === l.objects.join() && l.inside_hoop === true && typeof l.group === "string", "  the new lettering selected, its group, inside the hoop");
  check(S().doc.objects.every((o) => o.thread === "t1"), "  the design's first thread");
  const seen = result(await call("read_design"))!.letterings;
  check(seen.length === 1 && seen[0].group === l.group && seen[0].text === "LOGO" && seen[0].objects.length === 4, "read_design: the letterings with their group and objects");

  // changed
  r = await call("set_text", { group: l.group, text: "LOGO 2", height: 12, letter_spacing: 1 });
  const m = result(r)!;
  check(r.ok && m.changed === true && m.text === "LOGO 2" && m.height === 12 && m.letter_spacing === 1 && m.objects.length === 5 && S().past.length === 2, "set_text: text, height and spacing, one Undo step");
  r = await call("set_text", { group: l.group, height: 12 });
  check(r.ok && result(r)!.changed === false && S().past.length === 2, "the values it has: changed false, no step");
  r = await call("set_text", { group: l.group, font: "ttf:/fonts/Nunito-Variable.ttf" });
  check(r.ok && result(r)!.font === "ttf:/fonts/Nunito-Variable.ttf" && S().past.length === 3, "another font, one Undo step");

  // refusals
  const before = json();
  check(refused(await call("add_text", { text: "X", font: "emb:nessuno", height: 10, position: [10, 10] }), "font_not_found", "font"), "a font that is not there: refused");
  check(refused(await call("add_text", { text: "X", height: 500, position: [10, 10] }), "bad_argument", "height"), "a height out of range: refused by the schema");
  check(refused(await call("add_text", { text: "§", height: 10, position: [10, 10] }), "no_letters", "text"), "no letter in the font: refused");
  check(refused(await call("add_text", { text: "X", height: 10, position: [10, 10], thread: "zz" }), "thread_not_found", "thread"), "a thread that is not there: refused");
  check(refused(await call("set_text", { group: "nessuno", text: "X" }), "not_found", "group"), "a lettering that is not there: refused");
  check(refused(await call("set_text", { group: l.group }), "bad_argument", "text"), "nothing to change: refused");
  S().setDoc({ ...S().doc, objects: S().doc.objects.map((o) => ({ ...o, locked: true })) }, { history: false });
  const lockedDoc = json();
  check(refused(await call("set_text", { group: l.group, text: "Y" }), "locked", "group") && json() === lockedDoc, "a locked lettering: refused");
  S().setDoc(JSON.parse(before), { history: false });
  check(json() === before && S().past.length === 3, "  after the refusals the design as it was");

  for (let i = 0; i < 3; i++) await call("undo");
  check(json() === first && S().past.length === 0, "Undo all the way: the design as it was");

  done("assistente/text");
}
void main();
