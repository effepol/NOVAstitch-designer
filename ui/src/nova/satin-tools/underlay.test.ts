// SplitGroup.underlay (standard, nsd-format #21; Designer #294; Signor Poletti, 06/12, «RD8,
// seguito»): "perPart" (the default, missing) or "first". For now the Designer reads it and keeps
// it: every making again of the group (lines, start and end, overlap, corners, the program's own
// start and end, a whole move, a file saved and opened again) leaves it as it was. A group with
// "first" is still sewn piece by piece, and the user is told once: «Questo gruppo chiede prima
// tutti i sottopunti: arriverà in una prossima versione». The real "first" comes after 1.0.

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { initSync, StitchEngine } from "../../wasm/pkg/filum_wasm";
import { useStore, emptyDoc } from "../../store";
import type { DesignObject, SplitGroup, StitchDocument } from "../../types";
import { runCommand } from "../core/commands";
import { readProject } from "../format/read";
import { nsdText } from "../format/serialize";
import { t } from "../core/i18n";
import { installSatinTools } from "./install";
import { newFirstUnderlay, refreshAutoEnds, underlayOf } from "./group";
import { K_CUTS, K_OUT, shape } from "./fixtures";

initSync({ module: readFileSync(path.join(process.cwd(), "src", "wasm", "pkg", "filum_wasm_bg.wasm")) });
const engine = new StitchEngine();
const s = () => useStore.getState();
const doc = () => s().doc;
const THREADS = [{ id: "T1", name: "Rosso", color: "#cc0000", brand: "", code: "" }];
const groups = (d: StitchDocument = doc()): SplitGroup[] => d.nova?.splitGroups ?? [];
const toasts = () => (s().toasts as { text: string }[]).map((x) => x.text);
const NOTICE = t("m.split.underlayFirst");
const tick = () => new Promise<void>((r) => setTimeout(r, 0));
const stitches = (d: StitchDocument) => Array.from((engine.plan(JSON.stringify(d)) as { coords: Float32Array }).coords);
const same = (a: number[], b: number[]) => a.length === b.length && a.every((x, i) => x === b[i]);
const enc = new TextEncoder();

/** The design with the «k» split, its group's underlay set as a file would have it (undefined: missing). */
function kWith(underlay: "perPart" | "first" | undefined): StitchDocument {
  s().setDoc({ ...emptyDoc(), threads: THREADS, objects: [shape("k", [K_OUT])] });
  runCommand("m.split.apply", { id: "k", cuts: K_CUTS, directions: [] });
  const d = doc();
  const g = groups(d)[0];
  const { underlay: _u, ...rest } = g as SplitGroup & { underlay?: string };
  void _u;
  return { ...d, nova: { ...d.nova!, splitGroups: [underlay ? { ...rest, underlay } : rest] as SplitGroup[] } };
}

const IT = JSON.parse(readFileSync(path.join(process.cwd(), "src", "nova", "satin-tools", "it.json"), "utf8")) as Record<string, string>;
check(IT["m.split.underlayFirst"] === "Questo gruppo chiede prima tutti i sottopunti: arriverà in una prossima versione", "the notice, word for word");

const off = installSatinTools();

for (const u of ["first", "perPart", undefined] as const) {
  const tag = u ?? "missing";
  const kept = (what: string) => {
    const g = groups()[0];
    check(!!g && underlayOf(g) === u && ("underlay" in g) === (u !== undefined), `${tag}: ${what}, the underlay stays as it was`);
  };
  s().setDoc(kWith(u));
  const g = groups()[0];
  runCommand("m.split.edit", { group: g.id, cuts: K_CUTS.slice(0, -1), rungs: [] });
  kept("lines changed");
  runCommand("m.split.edit", { group: g.id, cuts: K_CUTS, rungs: [] });
  runCommand("m.split.setEnds", { group: g.id, start: [0.5, 0.5], end: null });
  kept("start moved");
  runCommand("m.split.setOverlap", { group: g.id, overlap: 0.7 });
  kept("overlap changed");
  // the program's own start and end, made again when the neighbours change
  s().setDoc(kWith(u));
  const before = doc();
  const lone: DesignObject = { ...shape("x", [[[40, 0], [44, 0], [44, 4], [40, 4]]]), stitch: before.objects[0].stitch };
  const again = refreshAutoEnds({ ...before, objects: [lone, ...before.objects] });
  const ga = groups(again)[0];
  check(!!ga && underlayOf(ga) === u, `${tag}: start and end worked out again, the underlay stays as it was`);
  // saved and opened again
  const back = readProject("Prova.nsd", enc.encode(nsdText(doc()))).doc;
  check(underlayOf(groups(back)[0]) === u, `${tag}: saved and opened again, the underlay stays as it was`);
  runCommand("m.split.setEnds", { group: groups()[0].id, start: null, end: null });
  // unlinked: the record is gone with it
  runCommand("m.split.unlink", { group: groups()[0].id });
  check(groups().length === 0, `${tag}: unlinked, no record left`);
}

// "first" is sewn as "perPart": the same stitches
{
  const first = kWith("first");
  const perPart = kWith("perPart");
  const missing = kWith(undefined);
  const a = stitches(first);
  check(a.length > 0 && same(a, stitches(perPart)) && same(a, stitches(missing)), `"first" sews piece by piece, as "perPart" and as missing (${a.length / 2} points)`);
}

// the notice, once for each group asking for "first"
{
  const told = new Set<string>();
  const d = kWith("first");
  check(newFirstUnderlay(d, told).length === 1 && newFirstUnderlay(d, told).length === 0, "the notice is for a group once");
  check(newFirstUnderlay(kWith("perPart"), new Set()).length === 0 && newFirstUnderlay(kWith(undefined), new Set()).length === 0, "no notice for \"perPart\" or a missing underlay");
}
async function notices(): Promise<void> {
  // the notices of the groups above told first
  await tick();
  s().set({ toasts: [] } as never);
  s().setDoc(kWith("perPart"));
  await tick();
  check(!toasts().includes(NOTICE), "a design with a \"perPart\" group: no notice");
  const d = kWith("first");
  s().set({ toasts: [] } as never);
  s().setDoc(d);
  await tick();
  check(toasts().filter((x) => x === NOTICE).length === 1, "a design opened with a \"first\" group: the notice, once");
  s().set({ toasts: [] } as never);
  runCommand("m.split.setOverlap", { group: groups()[0].id, overlap: 0.5 });
  runCommand("m.split.setEnds", { group: groups()[0].id, start: [0.5, 0.5], end: null });
  await tick();
  check(!toasts().includes(NOTICE), "the same group changed again: no more notice");
  off();
  done("SplitGroup.underlay: kept as it was, \"first\" sewn piece by piece with a notice once");
}
void notices();
