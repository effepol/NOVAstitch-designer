// The design in a lettering pass (contract rev 1888, for module r): TextPassContext.doc.
// d.1 an edit of a lettering already in the design (`before` given): the pass gets the design as it is,
//     a copy, not the store's object;
// d.2 read only: a pass that writes to it fails and is skipped (the objects without it), and the
//     design in the store is unchanged;
// d.3 a new lettering (no `before`) and the font editor's preview: no `doc`;
// d.4 a `doc` given by the caller is passed on as it is.

import { check, done } from "./testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import type { DesignObject, StitchDocument } from "../../types";
import { emptyDoc, useStore } from "../../store";
import type { TextSpec } from "../../lib/text";
import { registerTextPass, runTextPasses, type TextPassContext } from "./textPasses";

const src = (...p: string[]) => readFileSync(path.join(process.cwd(), "src", ...p), "utf8");
const obj = (id: string): DesignObject =>
  ({ id, name: id, thread: "T", visible: true, locked: false, trimAfter: false, stopAfter: false, paths: [], stitch: { type: "running" } }) as unknown as DesignObject;
const spec = { group: "g", content: "A" } as unknown as TextSpec;

const design: StitchDocument = { ...emptyDoc(), objects: [obj("x"), obj("y")] };
useStore.setState({ doc: design });

void (async () => {
  const seen: (TextPassContext["doc"] | undefined)[] = [];
  const off = registerTextPass({ id: "test.sees", module: "test", pass: (_s, o, ctx) => (seen.push(ctx.doc), o) });

  // d.1
  const before = [obj("l1")];
  await runTextPasses(spec, [obj("l1")], { before });
  const d = seen[0];
  check(!!d && d.objects.map((o) => o.id).join() === "x,y", "d.1 an edit: the pass sees the design");
  check(d !== design && d?.objects !== design.objects, "d.1 a copy, not the store's design");

  // d.2
  const offW = registerTextPass({
    id: "test.writes",
    module: "test",
    pass: (_s, o, ctx) => {
      (ctx.doc as StitchDocument).objects.push(obj("z"));
      return [...o, obj("added")];
    },
  });
  const warn = console.warn;
  let warned = 0;
  console.warn = () => void warned++;
  const out = await runTextPasses(spec, [obj("l1")], { before });
  console.warn = warn;
  offW();
  check(Object.isFrozen(seen[1]) && Object.isFrozen(seen[1]?.objects[0]), "d.2 frozen, to the objects");
  check(warned === 1 && out.map((o) => o.id).join() === "l1", "d.2 a pass that writes to it is skipped");
  check(useStore.getState().doc === design && design.objects.length === 2, "d.2 the design in the store is unchanged");

  // d.3
  seen.length = 0;
  await runTextPasses(spec, [obj("l1")], {});
  await runTextPasses(spec, [obj("l1")]);
  check(seen.length === 2 && seen.every((x) => x === undefined), "d.3 a new lettering: no doc");
  check(/layoutLettering\(\s*\{ group: "preview"[^)]*\},\s*f,\s*\)/.test(src("components", "LetteringTools.tsx")), "d.3 the font editor's preview gives no `before`, so no doc");

  // d.4
  seen.length = 0;
  const given = Object.freeze({ ...design });
  await runTextPasses(spec, [obj("l1")], { before, doc: given });
  check(seen[0] === given, "d.4 a doc given by the caller is passed on");

  off();
  done("passi delle scritte: il disegno in sola lettura");
})();
