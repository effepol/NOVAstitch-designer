// NOVAstitch (module m, B114, B158–B160): the join guides of a joined script.
//   jg.1 the file: in font.ext["app.novastitch.designer.font"].joinGuides beside highExit, kept as written in the font file;
//        a font without them stays as it is; one that can't be read counts as missing
//   jg.2 «Controlla il font»: a letter whose stroke leaves outside the mark is said; inside it, nothing; a brush script
//        (arriveIsHint) is checked on the leaving stroke only (B159 point 2); without guides nothing is said
//   jg.4 the elbow is orange from 5° off the mark (B161)
//   jg.3 the letters that end high leave by the high mark; their «.alto» followers arrive by it

import { check, done } from "../core/testkit";
import { HIGH_KEY } from "../../lib/fonts";
import type { DesignObject } from "../../types";
import { joinIssues } from "./checks";
import { memStore, satin } from "./fontkit";
import { guideValue } from "./guides";
import { isElbow, joinsOf, readJoins, sideStroke, START_JOINS, unreadableJoins, withJoins, type Joins } from "./joinGuides";
import { emptyGlyph, newFont, type FontProject } from "./model";
import { fontFile, readFontFile } from "./nsdFont";
import { readWork, writeWork } from "./workFile";

const same = (msg: string, a: unknown, b: unknown) => check(JSON.stringify(a) === JSON.stringify(b), `${msg}${JSON.stringify(a) === JSON.stringify(b) ? "" : `: ${JSON.stringify(a)} not ${JSON.stringify(b)}`}`);

// --- jg.1
const ext = { highExit: ["o"], highSuffix: ".alto" };
const j: Joins = { arrive: { height: 0.32, width: 0.21, angle: 46 }, leave: { height: 0.32, width: 0.21, angle: 50 }, high: { height: 0.85, width: 0.21, angle: 28 } };
const base = newFont();
const info = withJoins({ ...base.info, name: "Unito", font_license: "OFL", [HIGH_KEY]: ext }, j);
same("jg.1 beside highExit and highSuffix, which stay", info[HIGH_KEY], { ...ext, joinGuides: j });
same("jg.1 taken off: the key keeps the rest", withJoins(info, null)[HIGH_KEY], ext);
check(!(HIGH_KEY in withJoins({ ...base.info }, null)), "jg.1 a font without guides and without the key: no key added");
same("jg.1 more than 6 decimals: 6", (withJoins(base.info, { ...j, arrive: { ...j.arrive, height: 0.123456789 } })[HIGH_KEY] as { joinGuides: Joins }).joinGuides.arrive.height, 0.123457);
for (const bad of [{ joinGuides: { arrive: j.arrive } }, { joinGuides: { ...j, leave: { ...j.leave, width: 0 } } }, { joinGuides: { ...j, arrive: { ...j.arrive, angle: 120 } } }, { joinGuides: { ...j, high: {} } }, { joinGuides: { ...j, arriveIsHint: "yes" } }])
  check(readJoins(bad) === null, `jg.1 unreadable, counted as missing: ${JSON.stringify(bad).slice(0, 60)}`);
check(readJoins(ext) === null && readJoins(undefined) === null, "jg.1 a font that says nothing: no guides");

const W = 8;
const xH = guideValue(base.guides, "xHeight");
/** A letter from its left at `from` to its right at `to` (heights in parts of the x-height), one satin column. */
const letter = (from: number, to: number): DesignObject[] => [{ ...satin("a", 0, -from * xH, W, -to * xH, 0.15 * xH), thread: "k1" } as DesignObject];
const fontWith = (joins: Joins | null, letters: Record<string, DesignObject[]>): FontProject => ({
  ...base,
  info: withJoins({ ...base.info, name: "Unito", font_license: "OFL", [HIGH_KEY]: ext }, joins),
  glyphs: Object.fromEntries(Object.entries(letters).map(([c, objects]) => [c, { ...emptyGlyph(), status: "done" as const, objects }])),
});
const p = fontWith(j, { n: letter(0.32, 0.32), m: letter(0.32, 0.6), o: letter(0.32, 0.85) });
void (async () => {
const file = readFontFile((await fontFile(p, "a.b", 1, {})).bytes);
// the work file of the Font Creator: saved, opened, saved again, opened again
const store = memStore();
await writeWork(p, store, "F", []);
const once = (await readWork(store, "F")).font!;
await writeWork(once, store, "F", []);
same("jg.1 open and save again: kept", joinsOf((await readWork(store, "F")).font!.info), j);
same("jg.1 in the font file, as written", (file.font.ext as Record<string, unknown>)[HIGH_KEY], { ...ext, joinGuides: j });

// --- jg.2, jg.3
const kinds = (f: FontProject) => joinIssues(f, Object.keys(f.glyphs)).map((i) => i.id).sort();
same("jg.2 «m» leaves at 0.6, outside its mark: said; «n» inside: nothing", kinds(p), ["joinLeave:m"]);
same("jg.3 «o» ends high: it leaves by the high mark", kinds(p).includes("joinLeave:o"), false);
same("jg.3 …without the high mark, by the low one: said", kinds(fontWith({ arrive: j.arrive, leave: j.leave }, { o: letter(0.32, 0.85) })), ["joinLeave:o"]);
same("jg.3 «n.alto» arrives high, by the high mark: nothing said", kinds(fontWith(j, { "n.alto": letter(0.85, 0.32) })), []);
const low = fontWith(j, { e: letter(0.6, 0.32) });
same("jg.2 a stroke that arrives outside its mark: said", kinds(low), ["joinArrive:e"]);
same("jg.2 a brush script: the arriving mark is an indication, nothing said", kinds(fontWith({ ...j, arriveIsHint: true }, { e: letter(0.6, 0.32) })), []);
same("jg.2 …the leaving one still is", kinds(fontWith({ ...j, arriveIsHint: true }, { e: letter(0.6, 0.6) })), ["joinLeave:e"]);
same("jg.2 a font without guides: nothing said", kinds(fontWith(null, { m: letter(0.6, 0.6) })), []);
same("jg.2 the guides a font starts with are readable", readJoins({ joinGuides: START_JOINS }), START_JOINS);

// a round letter without an entry stroke (0's «c»): an arc of 240° open to the right, its left edge at x = 0 and at
// half the x-height; the column's ends are far from that edge: measured where the edge is
const R = 0.4 * xH, w = 0.15 * xH, cy = -0.5 * xH, cx = R + w / 2;
const rail = (r: number) => ({ closed: false, nodes: Array.from({ length: 25 }, (_, i) => { const a = ((60 + (240 * i) / 24) * Math.PI) / 180; return { p: [cx + r * Math.cos(a), cy - r * Math.sin(a)] as [number, number] }; }) });
const c = { ...satin("c", 0, 0, 1, 0, w), paths: [rail(R + w / 2), rail(R - w / 2)], thread: "k1" } as DesignObject;
const sc = sideStroke([c], "arrive", xH)!;
check(Math.abs(sc.height - 0.5) < 0.03 && sc.at[0] < 0.1 * xH, `jg.2 «c» round: it arrives at its left edge, at half height (${sc.height.toFixed(2)}, x ${sc.at[0].toFixed(2)})`);
same("jg.2 «c» with the arrive mark at half height: nothing said", kinds(fontWith({ ...j, arrive: { height: 0.5, width: 0.12, angle: 40 } }, { c: [c] })).filter((k) => k.startsWith("joinArrive")), []);
check(unreadableJoins({ joinGuides: { arrive: j.arrive } }) && !unreadableJoins({}) && !unreadableJoins({ joinGuides: j }), "jg.1 unreadable guides are told apart from no guides (the panel says so)");
check(!isElbow(41, 40) && !isElbow(36, 40) && isElbow(45, 40) && isElbow(-10, 40), "jg.4 the elbow is orange from 5° off the mark (B161): 41° against 40° is not one");

done("Le guide dell'attacco (B114, B158–B160)");
})();
