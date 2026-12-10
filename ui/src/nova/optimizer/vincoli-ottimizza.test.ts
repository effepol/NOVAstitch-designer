// Module r: the user's order rules (nova.order, rev 1904) in «Ottimizza disegno»: always respected; two rules
// against each other mean no optimization and a warning in Italian with the two names. On the engine's real plan.

import { check, done } from "../core/testkit";
import type { DesignObject, StitchDocument } from "../../types";
import { emptyDoc } from "../../store";
import { fillRect } from "../font-creator/fontkit";
import { optimizeDesign, outcomeText } from "./commands";

const RED = { id: "k1", name: "Rosso", color: "#cc0000", brand: "", code: "" };
const order = (o: DesignObject, rule: unknown): DesignObject => ({ ...o, nova: { ...(o.nova ?? {}), order: rule } } as DesignObject);
const named = (o: DesignObject, name: string): DesignObject => ({ ...o, name, thread: "k1" });
const design = (objects: DesignObject[]): StitchDocument => ({ ...emptyDoc(), threads: [RED], objects });
const row = () => [named(fillRect("A", 0, 0, 8, 8, 0), "Quadrato A"), named(fillRect("B", 20, 0, 8, 8, 0), "Quadrato B"), named(fillRect("C", 40, 0, 8, 8, 0), "Quadrato C")];
const seq = (d: StitchDocument) => d.objects.filter((o) => ["A", "B", "C"].includes(o.id)).map((o) => o.id).join("");

// a rule the nearest-first order breaks: C before A
{
  const [a, b, c] = row();
  const out = optimizeDesign(design([a, b, order(c, { before: ["A"] })]), { force: true });
  const s = seq(out.doc);
  check(s.indexOf("C") < s.indexOf("A"), `«C prima di A» respected (order ${s})`);
  check(!out.warning, "no warning when the rules hold together");
}

// inColor: last among the objects of its thread
{
  const [a, b, c] = row();
  const out = optimizeDesign(design([order(a, { inColor: "last" }), b, c]), { force: true });
  check(seq(out.doc).endsWith("A"), `A «last in its colour» is sewn last (order ${seq(out.doc)})`);
}

// a group: «before group:g»
{
  const [a, b, c] = row();
  const g = (o: DesignObject) => ({ ...o, group: "g" }) as DesignObject;
  const out = optimizeDesign(design([g(a), g(b), order(c, { before: ["group:g"] })]), { force: true });
  check(seq(out.doc).startsWith("C"), `C before the group {A, B} (order ${seq(out.doc)})`);
}

// two rules against each other: nothing changes, the warning names both
{
  const [a, b, c] = row();
  const d = design([order(a, { before: ["B"] }), order(b, { before: ["A"] }), c]);
  const out = optimizeDesign(d, { force: true });
  check(!out.changed && out.doc === d, "contradicting rules: the design is not optimized");
  const msg = outcomeText(out);
  check(msg.includes("Quadrato A") && msg.includes("Quadrato B") && msg.includes("non è stato ottimizzato"), `the warning, in Italian, with the two names: ${msg}`);
}

done("vincoli-ottimizza");
