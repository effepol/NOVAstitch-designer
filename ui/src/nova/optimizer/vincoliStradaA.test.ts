// Module r (the Architect's board B81): the user's order rules (nova.order, rev 1904) in «Ottimizza disegno» on strada A,
// with the engine and the net, as the program runs it. The rules always hold in the design it gives, also when the order
// drawn breaks them and when keeping them costs; without rules the result is the same as before; two rules against each
// other: strada A does not start and names the two objects.
import { check, done } from "../core/testkit";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { emptyDoc } from "../../store";
import { defaultStitch } from "../../lib/geometry";
import { fillRect } from "../font-creator/fontkit";
import { optimizerEngine } from "./optimizerEngine";
import { stradaAAnswer } from "./stradaAEngine";
import { broken, inOrder, unitOf } from "./vincoli";
import { stradaAText, type StradaAReport } from "./stradaAClient";

const eng = optimizerEngine();
const order = (o: DesignObject, rule: unknown): DesignObject => ({ ...o, nova: { order: rule } }) as unknown as DesignObject;
const sq = (id: string, x: number, thread = "k1") => ({ ...fillRect(id, x, 0, 8, 8, 0), name: `Quadrato ${id}`, thread }) as DesignObject;
const col = (id: string, a: Vec2, b: Vec2, w: number) => ({ id, name: id, thread: "k1", visible: true, locked: false, trimAfter: false, stopAfter: false, stitch: defaultStitch("satin"), paths: [[a, b], [[a[0], a[1] + w], [b[0], b[1] + w]]].map((q) => ({ closed: false, nodes: q.map((p) => ({ p })) })) }) as unknown as DesignObject;
const design = (objects: DesignObject[]) => ({ ...emptyDoc(), threads: ["k1", "k2"].map((id) => ({ id, name: id, color: id === "k1" ? "#cc0000" : "#0000cc", brand: "", code: "" })), objects }) as StitchDocument;
const go = (objects: DesignObject[]) => stradaAAnswer(eng, { doc: design(objects), params: { rounds: 40, tries: 100 } });
const seq = (d: StitchDocument, ids: string[]) => [...new Set(d.objects.map(unitOf))].filter((x) => ids.includes(x)).join("");
const ABC = ["A", "B", "C"], text = (r: { report: unknown }) => stradaAText(r.report as StradaAReport);

{
  const out = go([sq("A", 0), sq("B", 20), order(sq("C", 40), { before: ["A"] })]), s = seq(out.doc, ABC);
  check(s.length === 3 && s.indexOf("C") < s.indexOf("A") && out.report.verdict.keep === "after" && out.report.verdict.order === true, `vo.1 C before A, drawn A B C: sewn ${s}, applied`);
  check(!!text(out).length && text(out).includes("order"), `vo.1 the message says it: ${text(out)}`);
}
{
  const out = go([order(sq("A", 0), { inColor: "last" }), sq("B", 20), sq("C", 40)]);
  check(seq(out.doc, ABC).endsWith("A"), `vo.2 A last in its colour: sewn ${seq(out.doc, ABC)}`);
}
{
  const g = (o: DesignObject) => ({ ...o, group: "g" }) as DesignObject;
  const out = go([g(sq("A", 0)), g(sq("B", 20)), order(sq("C", 40), { before: ["group:g"] })]);
  check(seq(out.doc, ABC).startsWith("C"), `vo.3 C before the group of A and B: sewn ${seq(out.doc, ABC)}`);
}
{
  // drawn in the right order, kept though going back and forth costs: near pieces, the rules want far ones in between
  const d = [col("A", [0, 0], [10, 0], 3), order(col("C", [40, 0], [50, 0], 3), { after: ["A"], before: ["B"] }), col("B", [12, 0], [22, 0], 3)];
  const free = go(d.map((o) => ({ ...o, nova: undefined }) as unknown as DesignObject)), out = go(d);
  const shown = out.report.verdict.keep === "after" ? out.doc : design(d);
  check(seq(shown, ABC) === "ACB" && !broken(d, shown.objects).length, `vo.4 A, then C, then B: sewn ${seq(shown, ABC)} (without rules ${seq(free.doc, ABC)}), verdict ${JSON.stringify(out.report.verdict)}`);
  check(seq(free.doc, ABC) !== "ACB", "vo.4 without the rules the route goes another way (the rules are what keeps it)");
}
{
  // two colours: the blue one drawn first must come after the red
  const out = go([order(sq("A", 0, "k2"), { after: ["B"] }), sq("B", 20), sq("C", 40)]), s = seq(out.doc, ABC);
  check(s.indexOf("B") < s.indexOf("A"), `vo.5 a rule between two colours: sewn ${s}`);
}
{
  const no = (f: () => unknown) => { try { f(); return ""; } catch (e) { return (e as Error).message; } };
  const msg = no(() => go([order(sq("A", 0), { before: ["B"] }), order(sq("B", 20), { before: ["A"] }), sq("C", 40)]));
  check(msg.includes("Quadrato A") && msg.includes("Quadrato B"), `vo.6 two rules against each other: it does not start: ${msg}`);
}
{
  const h = { ...sq("H", 60), visible: false } as DesignObject, d = [sq("A", 0), h, sq("B", 20), order(sq("C", 40), { before: ["A"] })];
  check(inOrder(d).map((o) => o.id).join("") === "BCAH" && inOrder(d.slice(0, 3)).length === 3, `vo.7 a hidden object stays after the one it was after: ${inOrder(d).map((o) => o.id).join("")}`);
  const same = [sq("A", 0), sq("B", 20)];
  check(inOrder(same) === same, "vo.7 without rules the list is the same one");
}
done("vincoliStradaA");
