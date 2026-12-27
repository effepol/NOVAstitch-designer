// Module m, B96 (module 0's review of #656): two places of Ottimizza still looked at `locked` only, so a «Non
// ottimizzare» piece could change after Ottimizza.
// ns.1 a «Non ottimizzare» lettering, its numbers with more decimals than the file keeps, alone and next to other
//      pieces: after Ottimizza the same stitches (as ld.10 for a locked one); the numbers not rounded (asSaved, #648).
// ns.3 the same for pieces that are no lettering (Ottimizza leaves letterings aside already): three «Non ottimizzare»
//      columns with such numbers among free ones keep their numbers and their stitches.
// ns.4 a stop on a «Non ottimizzare» piece is no «loose stop» for Ottimizza's notice (looseStop): it holds it already.
// ns.2 its own length for a trim («Rasafilo oltre», text.nova.trimOver) is not laid to rest (atRest): its trims kept.

import { check, done } from "../core/testkit";
import type { DesignObject, StitchDocument } from "../../types";
import { emptyDoc } from "../../store";
import { run, satin } from "../font-creator/fontkit";
import { letteringDoc } from "../font-creator/letteringFixture";
import { optimizerEngine } from "../optimizer/optimizerEngine";
import { planWith, stradaAAnswer } from "../optimizer/stradaAEngine";
import { atRest } from "../core/trimOver";
import { looseStop } from "../optimizer/fermataLibera";

const eng = optimizerEngine();
const docOf = (objects: DesignObject[]): StitchDocument => ({ ...emptyDoc(), threads: [{ id: "k1", name: "Rosso", color: "#cc0000", brand: "", code: "" }], objects: objects.map((o) => ({ ...o, thread: "k1" })) });
const col = (id: string, x: number, y = 0) => satin(id, x, y, x + 20, y, 3);
const held = (o: DesignObject): DesignObject => ({ ...o, nova: { ...o.nova, noOptimize: true } }) as DesignObject;
// moved by a length with more decimals than the file keeps
const odd = (o: DesignObject): DesignObject => ({ ...o, paths: o.paths.map((q) => ({ ...q, nodes: q.nodes.map((n) => ({ ...n, p: [n.p[0] + 0.1234567, n.p[1] + 0.7654321] as [number, number] })) })) }) as DesignObject;

// ns.1
const word = letteringDoc("ciao", "w").doc.objects.map((o) => held(odd(o)));
word.splice(2, 0, held({ ...run("w-1t", [[0.1234567, 2.7654321], [0.1234567, 9.7654321]]), text: word[0].text } as DesignObject));
const ids = new Set(word.map((o) => o.id)), spare = [col("p", 0, 40), col("r", 40, 40), col("q", 20, 40)];
const stitches = (d: StitchDocument) => {
  const p = planWith(eng, d), out: string[] = [];
  for (let i = 0; i < p.objects.length; i++) if (!(p.flags[i] & 31) && ids.has(d.objects[p.objects[i]]?.id)) out.push(`${d.objects[p.objects[i]].id} ${p.coords[2 * i]} ${p.coords[2 * i + 1]}`);
  return out;
};
for (const [name, more] of [["alone", []], ["next to other pieces", spare]] as const) {
  const doc = docOf([...word, ...more]), r = stradaAAnswer(eng, { doc }), out = r.report.verdict.keep === "before" ? doc : r.doc;
  const was = stitches(doc), now = stitches(out);
  check(was.length > 100 && was.join() === now.join(), `ns.1 a «Non ottimizzare» lettering ${name}: the same stitches, ${was.length} and ${now.length} (${r.report.verdict.keep})`);
  const kept = out.objects.filter((o) => ids.has(o.id)).every((o) => JSON.stringify(o.paths) === JSON.stringify(word.find((w) => w.id === o.id)!.paths));
  check(kept, `ns.1 ${name}: its numbers not rounded`);
}

// ns.3
const cols = [col("a", 0.1234567, 0.7654321), col("b", 30.1234567, 0.7654321), col("c", 60.1234567, 0.7654321)].map(held);
const colIds = new Set(cols.map((o) => o.id));
{
  const doc = docOf([...cols, col("p", 0, 40), col("r", 40, 40), col("q", 20, 40)]), r = stradaAAnswer(eng, { doc }), out = r.report.verdict.keep === "before" ? doc : r.doc;
  const mine = out.objects.filter((o) => colIds.has(o.id));
  check(mine.length === 3 && mine.every((o) => JSON.stringify(o.paths) === JSON.stringify(cols.find((c) => c.id === o.id)!.paths)), `ns.3 three «Non ottimizzare» columns among free ones: their numbers not rounded (${r.report.verdict.keep})`);
}

// ns.2
const own = docOf(letteringDoc("ciao", "v").doc.objects.map((o) => held({ ...o, text: { ...o.text!, nova: { ...o.text!.nova, trimOver: 2 } } } as DesignObject)));
const rests = (d: StitchDocument) => d.objects.filter((o) => o.text).some((o) => o.text!.nova?.trimOverRests);
check(!rests(atRest(own)), "ns.2 «Rasafilo oltre» of a «Non ottimizzare» lettering not laid to rest");
const locked = docOf(letteringDoc("ciao", "v").doc.objects.map((o) => ({ ...o, locked: true, text: { ...o.text!, nova: { ...o.text!.nova, trimOver: 2 } } }) as DesignObject));
check(!rests(atRest(locked)), "ns.2 as a locked one (as before)");
// ns.4
const stopped = (o: DesignObject): DesignObject => ({ ...o, stopAfter: true }) as DesignObject;
check(looseStop(docOf([stopped(col("s", 0))])) !== null, "ns.4 a stop on a free piece: the notice, as before");
check(looseStop(docOf([stopped(held(col("s", 0)))])) === null, "ns.4 a stop on a «Non ottimizzare» piece: no notice");
done("Non ottimizzare: scritta intatta dopo Ottimizza (revisione di 0, #656)");
