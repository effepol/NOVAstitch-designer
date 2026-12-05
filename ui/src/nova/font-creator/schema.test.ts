// Module k (Font Creator), part k-1: the nova block of font.json and its public
// schema (schema/font-nova.schema.json, JSON Schema 2020-12). Test k.8, schema part:
// the block the program writes is valid, the schema refuses what the program
// can't read, and the block read back gives the same font. (The whole of k.8,
// font.json read back with Ink/Stitch's fields untouched, comes with saving: k-2.)

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import Ajv2020 from "ajv/dist/2020";
import { setCapHeight, setGuide } from "./guides";
import { FONT_NOVA_SCHEMA, emptyGlyph, newFont, novaBlock, readNovaBlock, type FontProject } from "./model";

const schema = JSON.parse(readFileSync(path.resolve(process.cwd(), "..", "schema", "font-nova.schema.json"), "utf8"));
check(schema.$schema === "https://json-schema.org/draft/2020-12/schema" && schema.$id === "urn:novastitch:schema:font-nova", "k.8 the schema is JSON Schema 2020-12, urn:novastitch:schema:font-nova");
const validate = new Ajv2020({ allErrors: true, strict: true }).compile(schema);
const valid = (b: unknown) => {
  const ok = validate(b) as boolean;
  if (!ok) console.log(JSON.stringify(validate.errors));
  return ok;
};

// a new font
const fresh = novaBlock(newFont());
check(valid(fresh), "k.8 a new font's nova block is valid");
check(fresh.schemaVersion === FONT_NOVA_SCHEMA && fresh.capHeight === 15, "…version 1, font height 15 mm");

// a font with work in it
const f: FontProject = newFont();
f.guides = setGuide(setCapHeight(f.guides, 20), "xHeight", 11);
f.glyphs.A = { ...emptyGlyph(), status: "done", reference: ["M0 0L5 -15L10 0Z", "M3 -5H7"], margins: { left: 0.66, right: 0.7 }, edited: ["spacing", "pullComp"] };
f.glyphs.B = { ...emptyGlyph(), status: "doing" };
f.glyphs.C = emptyGlyph();
f.unassigned = [{ id: "g12", label: "", reference: ["M0 0H1V1Z"] }];
f.notAuthor = true;
f.rtl = true;
f.novaExtra = { "org.example.note": "kept" };
const block = novaBlock(f);
check(valid(block), "k.8 a font with guides moved, glyphs, groups to assign: valid");
check(Object.keys(block.glyphs as object).join() === "A,B", "a glyph with nothing to keep isn't written");
check(JSON.stringify((block.glyphs as Record<string, { edited: string[] }>).A.edited) === '["pullComp","spacing"]', "the parameters retouched by hand, sorted");

// read back: the same font
const back = readNovaBlock(JSON.parse(JSON.stringify(block)));
check(back.guides.capHeight === 20 && back.guides.manual.xHeight === 11 && Object.keys(back.guides.manual).length === 1, "read back: font height and the guide moved by hand");
check(back.glyphs.A.status === "done" && back.glyphs.A.reference.length === 2 && back.glyphs.A.margins?.right === 0.7 && back.glyphs.B.status === "doing", "read back: the glyphs' state, outline and margins");
check(back.unassigned.length === 1 && back.unassigned[0].id === "g12" && back.notAuthor && back.rtl, "read back: groups to assign, «not the author», right to left");
check(back.novaExtra["org.example.note"] === "kept" && novaBlock(back)["org.example.note"] === "kept", "an unknown field is kept for the next save");
check(JSON.stringify(novaBlock(back)) === JSON.stringify(block), "written again: the same block, byte for byte");

// the schema refuses what the program can't read
const bad: [string, Record<string, unknown>][] = [
  ["no version", { capHeight: 15 }],
  ["font height 0", { ...fresh, capHeight: 0 }],
  ["a status that doesn't exist", { ...fresh, glyphs: { A: { status: "finished" } } }],
  ["a guide that doesn't exist", { ...fresh, guides: { wide: 3 } }],
  ["the widest satin moved", { ...fresh, guides: { satinMax: 9 } }],
  ["a margin without its other side", { ...fresh, glyphs: { A: { status: "done", margins: { left: 1 } } } }],
];
for (const [what, b] of bad) check(!validate(b), `k.8 the schema refuses: ${what}`);

// what the program does with a block it can't fully read: the defaults, never a crash
const odd = readNovaBlock({ schemaVersion: 1, capHeight: -3, guides: { satinMax: 9, xHeight: "big" }, glyphs: { A: { status: "finished" }, B: 4 } });
check(odd.guides.capHeight === 15 && Object.keys(odd.guides.manual).length === 0 && odd.glyphs.A.status === "todo" && !odd.glyphs.B, "a block it can't read keeps the defaults");
check(readNovaBlock(null).guides.capHeight === 15 && readNovaBlock([1]).glyphs && true, "no block: a new font");

done("font nova block (k-1)");
