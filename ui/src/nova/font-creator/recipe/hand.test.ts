// Module q (B55, PR 3): starts and ends set by hand, and the warnings of a letter without a recipe.
//   q.80 a point set on the first or last piece is by hand; no point: none; the program's to choose when the letter says so
//   q.81 on a run between two pieces: not kept, and said, with the object; a letter of runs only keeps it
//   q.82 the choice is saved and read; a font without it is written as before, byte for byte
//   q.83 in an open cell: a point moved by hand is the digitizer's again; any other change (the letter moved, scaled,
//        turned) leaves the choice
//   q.84 the column to cut: said for a letter that needs it, not for a clean one, nor for a dot standing apart

import { emit } from "../../core/events";
import { check, done } from "../../core/testkit";
import { useStore } from "../../../store";
import { transformObject, type Mat } from "../../../lib/geometry";
import type { DesignObject, Vec2 } from "../../../types";
import { optimizerEngine } from "../../optimizer/optimizerEngine";
import { recipeIssues } from "../checks";
import { fillRect, run, satin, wireAppEngine } from "../fontkit";
import { emptyGlyph, newFont, novaBlock, readNovaBlock, type FontProject } from "../model";
import { closeCell, followDesign, openCell, session, setFreeEnds, startFont } from "../session";
import { cutsThatHelp } from "./cut";
import { handEnds } from "./hand";

const same = (what: string, got: unknown, want: unknown) => {
  const [a, b] = [JSON.stringify(got), JSON.stringify(want)];
  check(a === b, a === b ? what : `${what}: ${a?.slice(0, 300)} instead of ${b?.slice(0, 300)}`);
};
const font = (objects: DesignObject[], more: object = {}): FontProject => {
  const f = newFont();
  f.info = { ...f.info, name: "Prova" };
  f.glyphs.L = { ...emptyGlyph(), status: "doing", objects, ...more };
  return f;
};

(async () => {
  await wireAppEngine();
  const up = satin("up", 0, 0, 0, -10, 2);
  const foot = satin("foot", 0, 0, 8, 0, 2);
  const link = run("link", [[0, -10], [0, 0]]);
  const at = (o: DesignObject, side: "start" | "end", p: Vec2) => ({ ...o, [side]: p }) as DesignObject;

  // q.80
  same("q.80 no point set", handEnds({ objects: [up, link, foot] }), { lost: [] });
  const both = [at(up, "start", [0, -2.5]), link, at(foot, "end", [6, 0])];
  const h = handEnds({ objects: both });
  same("q.80 the start and the end by hand", [h.start?.object, h.start && Math.round(h.start.t * 1000), h.end?.object, h.end && Math.round(h.end.t * 1000), h.lost], ["up", 250, "foot", 750, []]);
  same("q.80 a point inside the letter is not its start", handEnds({ objects: [up, link, at(foot, "start", [0, 0])] }), { lost: [] });
  const freed = handEnds({ objects: both, free: ["start"] });
  same("q.80 the start is the program's", [freed.start, freed.end?.object], [undefined, "foot"]);

  // q.81
  const onRun = [at(link, "start", [0, -10]), up, foot];
  same("q.81 on a run: not kept", handEnds({ objects: onRun }), { lost: [{ side: "start", object: "link", at: [0, -10] }] });
  const said = recipeIssues(font(onRun), "L");
  same("q.81 said, with its object", said.map((i) => [i.kind, i.objId, i.at]), [["handStart", "link", [0, -10]]]);
  check(/«L»/.test(said[0]?.text ?? "") && !/k\.check/.test(said[0]?.text ?? "k.check"), `q.81 in words: ${said[0]?.text}`);
  same("q.81 the end too", recipeIssues(font([up, foot, at(link, "end", [0, 0])]), "L").map((i) => i.kind), ["handEnd"]);
  same("q.81 the program's to choose: nothing to say", recipeIssues(font(onRun, { free: ["start"] }), "L"), []);
  // a line of the letter's own, outside its columns (a serif in running stitch)
  const serif = at(run("serif", [[-4, -10], [-1.5, -10]]), "start", [-4, -10]);
  same("q.81 a line of the letter is a piece", [handEnds({ objects: [serif, up, foot] }), recipeIssues(font([serif, up, foot]), "L")], [{ lost: [], start: { object: "serif", t: 0 } }, []]);
  same("q.81 a letter of runs only", handEnds({ objects: [at(link, "start", [0, -10])] }).start?.object, "link");

  // q.82
  const kept = JSON.parse(JSON.stringify(novaBlock(font(both, { free: ["end"] }))));
  same("q.82 saved", kept.glyphs.L.free, ["end"]);
  same("q.82 read again", readNovaBlock(kept).glyphs.L.free, ["end"]);
  same("q.82 a font without it: nothing written", "free" in (novaBlock(font(both)).glyphs as Record<string, object>).L, false);
  same("q.82 an unknown side is not read", readNovaBlock({ ...kept, glyphs: { L: { status: "doing", free: ["middle"] } } }).glyphs.L.free, undefined);

  // q.83
  const unfollow = followDesign();
  startFont(font(both));
  setFreeEnds(["start", "end"], true);
  same("q.83 all letters: the program's", session().font.glyphs.L.free, ["start", "end"]);
  openCell("L");
  const edit = (id: string, change: (o: DesignObject) => DesignObject) => {
    useStore.getState().commit((d) => ({ ...d, objects: d.objects.map((o) => (o.id === id ? change(o) : o)) }));
    // what the program's bridge says at every change of the design
    emit("doc.changed", { commandId: null });
  };
  edit("foot", (o) => ({ ...o, name: "Foot" }));
  same("q.83 another change leaves the choice", session().font.glyphs.L.free, ["start", "end"]);
  const all = (what: string, m: Mat) => {
    useStore.getState().commit((d) => ({ ...d, objects: d.objects.map((o) => transformObject(o, m)) }));
    emit("doc.changed", { commandId: null });
    same(`q.83 the letter ${what}: the choice stays`, session().font.glyphs.L.free, ["start", "end"]);
  };
  all("moved", [1, 0, 0, 1, 1, 0]);
  all("scaled", [1.1, 0, 0, 1.1, 0, 0]);
  all("turned", [Math.cos(0.3), Math.sin(0.3), -Math.sin(0.3), Math.cos(0.3), 0, 0]);
  all("made wider", [1.3, 0, 0, 1, 0, 0]);
  edit("up", (o) => ({ ...o, start: [o.start![0], o.start![1] - 0.2] }));
  same("q.83 the start moved by hand is the digitizer's", session().font.glyphs.L.free, ["end"]);
  closeCell();
  setFreeEnds(["end"], false, ["L"]);
  same("q.83 taken back", ["free" in session().font.glyphs.L, handEnds(session().font.glyphs.L).end?.object], [false, "foot"]);

  unfollow();

  // q.84
  const eng = optimizerEngine();
  const T = [satin("bar", 0, 0, 14, 0, 3), satin("stem", 7, 1, 7, 14, 3)];
  const letter = (objects: DesignObject[], drawn = objects) => ({ name: "T", advance: 15, objects, drawn });
  same("q.84 a T: the bar", cutsThatHelp(letter(T), eng), ["bar"]);
  // drawn from the foot up, then under the bar to its end: clean in the font, nothing to say
  const clean = [satin("stem", 7, 14, 7, 1, 3), run("under", [[7, 1], [7, 0], [0, 0]]), satin("bar", 0, 0, 14, 0, 3)];
  same("q.84 a T the font already sews clean", cutsThatHelp(letter(T, clean), eng), []);
  same("q.84 a letter already clean", cutsThatHelp(letter([satin("down", 0, -10, 0, 0, 2), foot]), eng), []);
  same("q.84 a dot standing apart", cutsThatHelp(letter([satin("a", 0, 0, 0, -10, 3), satin("b", 0, -22, 0, -26, 3)]), eng), []);
  same("q.84 a fill", cutsThatHelp(letter([fillRect("f", 0, -10, 5, 10, 0), up]), eng), []);
  same("q.84 in the list, on its column", recipeIssues(font(T), "L", ["bar"]).map((i) => [i.kind, i.objId, !!i.at]), [["cut", "bar", true]]);
  const two = recipeIssues(font(T), "L", ["bar", "stem"]).map((i) => i.text);
  check(two.length === 2 && two.every((x) => x.includes("2") && !/k\.check/.test(x)), `q.84 two columns: how many, on each (${two[0]})`);

  done("hand");
})();
