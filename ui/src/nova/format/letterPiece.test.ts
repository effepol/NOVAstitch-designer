// nova.letterPiece: what a font's recipe changed on a piece of a letter (NSD standard, SPEC §16), so that the
// letter can be sewn without it. It must come back from a file as it was, stay on the piece when the lettering is
// moved, turned or sized, and a file without it is written as before.

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import Ajv2020 from "ajv/dist/2020";
import { transformObject } from "../../lib/geometry";
import type { DesignObject, LetterPiece } from "../../types";
import { readProject } from "./read";
import { nsdText } from "./serialize";

const schemaDir = path.resolve(process.cwd(), "..", "schema");
const json = (f: string) => JSON.parse(readFileSync(path.join(schemaDir, f), "utf8"));
const ajv = new Ajv2020({ allErrors: true, strict: true });
for (const f of ["double", "float"]) ajv.addFormat(f, { type: "number", validate: (n: number) => Number.isFinite(n) });
for (const f of ["uint", "uint8", "uint16", "uint32", "uint64", "int", "int32", "int64"]) ajv.addFormat(f, { type: "number", validate: (n: number) => Number.isInteger(n) });
ajv.addSchema(json("core.schema.json"));
const validate = ajv.compile(json("nsd.schema.json"));

const piece = (id: string, letterPiece?: LetterPiece): DesignObject =>
  ({ id, name: id, thread: "t1", visible: true, locked: false, trimAfter: false, stopAfter: false, paths: [{ closed: false, nodes: [{ p: [0, 0] }, { p: [10, 0] }] }], stitch: { type: "running" }, ...(letterPiece ? { nova: { letterPiece } } : {}) }) as unknown as DesignObject;
const design = (objects: DesignObject[]) => ({ version: 1, name: "Scritta", threads: [{ id: "t1", name: "Black", color: "#000000", brand: "", code: "" }], objects, nova: { schemaVersion: 1 } });
const save = (d: unknown) => JSON.parse(nsdText(readProject("Scritta.nsd", new TextEncoder().encode(JSON.stringify(d))).doc));
const piecesOf = (d: { objects: DesignObject[] }) => JSON.stringify(d.objects.map((o) => o.nova?.letterPiece ?? null));

const given: LetterPiece[] = [{ piece: 2, end: 1 }, { piece: 0, start: 0.25, link: "jump" }, { piece: 1, trimAfter: true }];
const d = design([...given.map((l, i) => piece(`o${i}`, l)), piece("o0-ltr1")]);
check(validate(d) === true, `a letter's pieces are valid ${ajv.errorsText(validate.errors)}`);
const saved = save(d);
check(piecesOf(saved) === piecesOf(d), "read and written: every piece as it was, the run between two pieces without it");
check(validate(saved) === true, `the written file is valid ${ajv.errorsText(validate.errors)}`);

for (const [what, wrong] of [["no piece", {}], ["a piece below 0", { piece: -1 }], ["a start over 1", { piece: 0, start: 1.2 }], ["an unknown link", { piece: 0, link: "bridge" }]] as const)
  check(!validate(design([piece("o", wrong as unknown as LetterPiece)])), `refused by the schema: ${what}`);

const a = (30 * Math.PI) / 180;
const turned = transformObject(d.objects[1], [1.7 * Math.cos(a), 1.7 * Math.sin(a), -1.7 * Math.sin(a), 1.7 * Math.cos(a), 12, -4], 30);
check(JSON.stringify(turned.nova?.letterPiece) === JSON.stringify(given[1]) && turned.paths[0].nodes[1].p[0] !== 10, "moved, turned and sized: the same, no place in it to follow");

const plain = design([piece("o0"), piece("o1")]);
check(!JSON.stringify(save(plain)).includes("letterPiece"), "a design without recipes is written without it");

done("letterPiece");
