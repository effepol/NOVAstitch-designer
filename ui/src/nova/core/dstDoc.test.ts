// docs/dst-export.md (module 0, request of 25/11): the DST export's conventions
// written down, with the same numbers as the code (a change in the code that
// leaves the document behind fails here).

import { check, done } from "./testkit";
import { readFileSync } from "node:fs";
import path from "node:path";

const root = path.resolve(process.cwd(), "..");
const read = (f: string) => readFileSync(path.join(root, f), "utf8");
const doc = read("docs/dst-export.md");
const dst = read("crates/formats/src/dst.rs");
const model = read("crates/core/src/model.rs");
const assemble = read("crates/core/src/assemble.rs");
const sewn = read("crates/core/src/sewn.rs");
const fill = read("crates/core/src/stitches/fill.rs");
const machine = model.slice(model.indexOf("impl Default for MachineSettings"), model.indexOf("impl Default for MachineSettings") + 800);
const num = (src: string, re: RegExp) => Number(src.match(re)?.[1]);

check(/max_stitch: 121,/.test(dst) && /max_jump: 121,/.test(dst) && doc.includes("12.1 mm") && doc.includes("121 units"), "longest movement: 121 × 0.1 mm = 12.1 mm");
check(/0\.1 mm/.test(doc) && /y \*\*down\*\*; the y flip happens here/.test(dst) && /\*\*y up\*\*/.test(doc), "0.1 mm, y up (the writer flips y)");
check(num(dst, /const TRIM_AT: usize = (\d+);/) === 3 && /## Trim = 3 jumps/.test(doc) && doc.includes("(+0.2, +0.2), (−0.4, −0.4), (+0.2, +0.2)"), "a trim is 3 jumps: +2, −4, +2 (0.1 mm)");
check(/Cmd::ColorChange \| Cmd::Stop =>/.test(dst) && /## Stop = colour change/.test(doc), "a stop is written as a colour change");
check(num(machine, /trim_distance: ([\d.]+),/) === 10 && doc.includes("10 mm by\n  default") && doc.includes("| Trim distance | 10 mm |"), "trim distance 10 mm");
check(num(machine, /sew_through: ([\d.]+),/) === 3 && doc.includes("`sewThrough`, 3 mm\n  by default") && doc.includes("| Sew-through length | 3 mm |"), "sewn through up to 3 mm");
check(doc.includes("sewn through when\n  what is sewn later covers it, and cut when it would show"), "between the two: sewn when covered, cut when it would show");
check(/jump_up_to: 0\.0,/.test(machine) && /jump_lock_over: 0\.0,/.test(machine) && doc.includes("| Jumps without trim | off (0) |") && doc.includes("`jumpLockOver` it has no locks"), "jumps without trim: off by default, short ones without locks");
check(num(sewn, /const JOIN_STITCH: f64 = ([\d.]+);/) === 2.5 && doc.includes("running\n  stitches of 2.5 mm") && doc.includes("| Link join stitch | 2.5 mm |"), "link join: 2.5 mm running stitches");
check(num(assemble, /const LETTER_UNCOVERED: f64 = ([\d.]+);/) === 0.5 && num(assemble, /const LETTER_JUMP: f64 = ([\d.]+);/) === 3 && doc.includes("| Inside a letter, uncovered up to | 0.5 mm; jump up to 3 mm |"), "inside a letter: 0.5 mm uncovered, a jump up to 3 mm (contract rev 2438)");
check(num(sewn, /const ONE_STITCH: f64 = ([\d.]+);/) === 5 && doc.includes("**one stitch up to 5 mm**") && doc.includes("| One stitch over bare fabric | up to 5 mm |"), "one stitch up to 5 mm over bare fabric (contract rev 2469)");
check(/ties: true,/.test(machine) && /lock_start: LockStyle::HalfStitch,/.test(machine) && /lock_end: LockStyle::HalfStitch,/.test(machine) && num(machine, /lock_scale: ([\d.]+),/) === 100 && num(machine, /lock_length: ([\d.]+),/) === 0.7 && doc.includes("*half stitch* at the start and at the end") && doc.includes("100 % size") && doc.includes("0.7 mm long"), "lock stitches on: half stitch, 100 %, 0.7 mm");
check(num(machine, /min_stitch: ([\d.]+),/) === 0.3 && doc.includes("0.3 mm by\ndefault") , "minimum stitch 0.3 mm");
check(num(machine, /max_stitch: ([\d.]+),/) === 12.1 && doc.includes("*maximum stitch* (12.1 mm by default)"), "maximum stitch 12.1 mm");
check(doc.includes("`novastitch convert design.nsd design.dst`") && doc.includes("cliConvert.test.ts"), "the command line writes the same file (and the test that checks it)");

const satin = read("crates/core/src/stitches/satin.rs");
check(/pub fn satin_span\(/.test(satin) && doc.includes("## A satin in several visits") && doc.includes("sew every\n  stitch of it once") && doc.includes("none on a column\n  under 1.2 mm") && doc.includes("an underlay chosen by hand stays under\n  every visit"), "a satin in several visits: the whole column's rows, cut; own underlay, none under 1.2 mm when automatic, by hand it stays");
check(/point_in_rings\(s, part\) \|\| dist_to_boundary\(part, s\) <= 1e-3/.test(fill) && doc.includes("## Where a fill starts and ends") && doc.includes("within 0.001 mm of it,\n  on every side and corner"), "a fill's start on its outline counts on every side (rule 1922)");
check(/static OBJECT_END: std::cell::Cell<bool>/.test(fill) && /!to_object_end;/.test(fill) && doc.includes("With E, the part sewn last (the only one, or the last island) is sewn by\n  sections") && doc.includes("A fill without E is sewn as before, stitch for stitch."), "a fill with E is sewn by sections, as Ink/Stitch (rule 1922, rev 1952)");
check(/## Changes\n/.test(doc) && /Every change to the DST export .* is written down here/s.test(doc) && /\| 25\/11\/2026 \| This document/.test(doc), "a register of the changes to the DST export (every future change is written down there)");

done("documento dell'esportazione DST");
