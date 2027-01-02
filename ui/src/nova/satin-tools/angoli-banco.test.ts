// Angoli come campo (contract rev 2205): the 6 bench files (contenuti 68f3257, measured by b as «prima»
// in 46c8585) must open with the very same stitches. Point 5 of the plan: old files are recognised from
// their lines, the field is written only at the first change of the satin, the points stay identical.
// Reference: angoli-banco-prima.json, the stitch plan's print of each file with the code before the field
// (r-motore d2590e8). Regenerate only with M_REGISTRA=1, never to make a check pass.

import { check, done } from "../core/testkit";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";
import { initSync, StitchEngine } from "../../wasm/pkg/filum_wasm";
import type { StitchDocument } from "../../types";
import { readProject } from "../format/read";
import { groupPlan } from "./group";
import { cornerStyleOf } from "./corners";

initSync({ module: readFileSync(path.join(process.cwd(), "src", "wasm", "pkg", "filum_wasm_bg.wasm")) });
const engine = new StitchEngine();
const DIR = path.join(process.cwd(), "src", "nova", "satin-tools", "angoli-banco");
const REF = path.join(process.cwd(), "src", "nova", "satin-tools", "angoli-banco-prima.json");
type Print = { objects: number; stitches: number; plan: string; style: string | null };

/** The stitch plan's print: every coordinate and flag, in order. */
const print = (doc: StitchDocument): Omit<Print, "style"> => {
  const p = engine.plan(JSON.stringify(doc)) as { coords: Float32Array; flags: Uint8Array };
  const h = createHash("sha256").update(JSON.stringify([Array.from(p.coords), Array.from(p.flags)])).digest("hex").slice(0, 16);
  return { objects: doc.objects.length, stitches: p.flags.length, plan: h };
};
/** Remade: the same stitches and flags, every coordinate within 0.0001 mm (the file keeps 6 decimals). */
const sameStitches = (a: StitchDocument, b: StitchDocument) => {
  const p = engine.plan(JSON.stringify(a)) as { coords: Float32Array; flags: Uint8Array };
  const q = engine.plan(JSON.stringify(b)) as { coords: Float32Array; flags: Uint8Array };
  let worst = 0;
  for (let i = 0; i < p.coords.length; i++) worst = Math.max(worst, Math.abs(p.coords[i] - q.coords[i]));
  const ok = p.coords.length === q.coords.length && p.flags.every((x, i) => x === q.flags[i]) && worst <= 1e-4;
  return { ok, worst, n: q.flags.length };
};
const files = readdirSync(DIR).filter((f) => f.endsWith(".nsd")).sort();
const open = (f: string) => readProject(f, readFileSync(path.join(DIR, f))).doc;
const firstSatin = (d: StitchDocument) => d.objects.find((o) => o.stitch.type === "satin")!.id;

if ((process as unknown as { env: Record<string, string | undefined> }).env.M_REGISTRA) {
  const out: Record<string, Print> = {};
  for (const f of files) {
    const d = open(f);
    out[f] = { ...print(d), style: cornerStyleOf(d, firstSatin(d)) };
  }
  writeFileSync(REF, JSON.stringify({ _: "Impronta del piano dei punti dei 6 file del banco angoli (contenuti 68f3257) col codice prima del campo, r-motore d2590e8.", ...out }, null, 2) + "\n");
  console.log("registrato", REF);
}
const ref = JSON.parse(readFileSync(REF, "utf8")) as Record<string, Print>;

check(files.length === 6, `the 6 bench files are here (${files.join(", ")})`);
for (const f of files) {
  const want = ref[f];
  const d = open(f);
  const now = print(d);
  // 1. opened: the same objects and the same stitches
  check(!!want && now.objects === want.objects && now.stitches === want.stitches && now.plan === want.plan, `${f}: opened, the same stitches (${now.objects} objects, ${now.stitches} stitches, ${now.plan})`);
  // 2. the corner style recognised from its lines, as before (linee a mano: none)
  const style = cornerStyleOf(d, firstSatin(d));
  check(style === (want?.style ?? null), `${f}: the corner style recognised from its lines (${style})`);
  // 3. every group made again from its record: still the same stitches
  let again = d;
  for (const g of d.nova?.splitGroups ?? []) again = groupPlan(again, g)?.doc ?? again;
  const re = sameStitches(d, again);
  check(re.ok && again.objects.length === d.objects.length, `${f}: its groups made again, the same stitches (${re.n}, at most ${re.worst.toExponential(1)} mm apart)`);
}
done("angoli-banco");
