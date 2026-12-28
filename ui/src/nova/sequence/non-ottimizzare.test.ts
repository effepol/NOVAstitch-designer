// Module m, B96 and B100 (the human decision-maker, rev 2779–2781): «Non ottimizzare», a third state of the Sequence's lock. The field is
// the standard's (nsd-format #48): objects[].nova.noOptimize, written only when true; font.noOptimize on a font.
//
// no.1 b.setOptimize: Libero (no `locked`, no `noOptimize`), Bloccato (`locked: true`, as today), Non ottimizzare
//      (`nova.noOptimize: true`, `locked` false); `false` never written; on every object given (a group, a lettering).
// no.2 the click goes Libero → Bloccato → Non ottimizzare → Libero (the order of the approved screen); a row with both
//      `locked` and `noOptimize` is Bloccato; a group whose objects differ is mixed and the click makes them all Bloccato.
// no.3 Ottimizza (strada A) leaves a «Non ottimizzare» satin whole and unchanged, stitch for stitch, as a locked one;
//      the others still go by the route.
// no.4 a «Non ottimizzare» object is not locked: it is picked, moved and changed as a free one.
// no.5 a lettering made with a font marked `noOptimize` is born «Non ottimizzare» on all its objects; with a font not
//      marked, Libero.
// no.7 locking and unlocking a lettering (Libero ↔ Bloccato) is no choice about «Non ottimizzare»: a font marked
//      noOptimize still decides; a mixed group's lock is read out as mixed (b's review of #656).
// no.6 changing the font: the state follows the new font, unless the user chose it by hand (then it stays as chosen).

import { check, done } from "../core/testkit";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { emptyDoc } from "../../store";
import { satin } from "../font-creator/fontkit";
import { optimizerEngine } from "../optimizer/optimizerEngine";
import { stradaAAnswer } from "../optimizer/stradaAEngine";
import { PROGRAM_SEARCH } from "../optimizer/params";
import { letteringFont, readFontFile } from "../font-creator/nsdFont";
import { DEFAULT_TEXT, layoutLettering, type TextSpec } from "../../lib/text";
import { setOptimize } from "./commands";
import { nextOptimize, optimizeState } from "../core/noOptimize";
import { readFileSync } from "node:fs";
import path from "node:path";
import { setLanguage, t } from "../core/i18n";
import "./texts";
setLanguage("it");

const RED = { id: "k1", name: "Rosso", color: "#cc0000", brand: "", code: "" };
const base = (): DesignObject[] => [satin("A", 0, 0, 10, 0, 2), satin("B", 10, 0, 10, 10, 2), satin("C", 0, 0, 0, 10, 2)].map((o) => ({ ...o, thread: "k1" }));
const docOf = (objects: DesignObject[]): StitchDocument => ({ ...emptyDoc(), threads: [RED], objects });
const B = (d: StitchDocument) => d.objects.find((o) => o.id === "B")!;
const fields = (o: DesignObject) => JSON.stringify({ locked: o.locked, noOptimize: o.nova?.noOptimize });

void (async () => {
  // no.1
  const d0 = docOf(base());
  const free = setOptimize(d0, { ids: ["B"], state: "free" });
  const locked = setOptimize(d0, { ids: ["B"], state: "locked" });
  const mine = setOptimize(d0, { ids: ["B"], state: "noOptimize" });
  check(!B(free).locked && B(free).nova?.noOptimize === undefined, `no.1 Libero: nothing written (${fields(B(free))})`);
  check(B(locked).locked === true && B(locked).nova?.noOptimize === undefined, `no.1 Bloccato: locked as today (${fields(B(locked))})`);
  check(!B(mine).locked && B(mine).nova?.noOptimize === true, `no.1 Non ottimizzare: nova.noOptimize true, not locked (${fields(B(mine))})`);
  const back = setOptimize(mine, { ids: ["B"], state: "free" });
  check(!JSON.stringify(back).includes("noOptimize") && !JSON.stringify(setOptimize(locked, { ids: ["B"], state: "free" })).includes('"locked":true'), "no.1 back to Libero: no `false` left behind, no field at all");
  const all = setOptimize(d0, { ids: ["A", "B", "C"], state: "noOptimize" });
  check(all.objects.every((o) => o.nova?.noOptimize === true), "no.1 on every object given (a group, a lettering)");

  // no.2
  check(optimizeState([B(free)]) === "free" && optimizeState([B(locked)]) === "locked" && optimizeState([B(mine)]) === "noOptimize", "no.2 the three states read back");
  check(nextOptimize("free") === "locked" && nextOptimize("locked") === "noOptimize" && nextOptimize("noOptimize") === "free", "no.2 the click: Libero → Bloccato → Non ottimizzare → Libero");
  check(optimizeState([{ ...B(mine), locked: true }]) === "locked", "no.2 locked and noOptimize both: Bloccato");
  check(optimizeState([B(free), B(mine)]) === "mixed" && nextOptimize("mixed") === "locked", "no.2 a mixed group: the click makes all Bloccato");

  // no.3
  const eng = optimizerEngine();
  const ans = stradaAAnswer(eng, { doc: mine, params: PROGRAM_SEARCH }) as unknown as { doc: StitchDocument };
  const of = (o: DesignObject) => (o as { visitOf?: string }).visitOf ?? o.id;
  const bs = ans.doc.objects.filter((o) => of(o) === "B");
  check(bs.length === 1 && JSON.stringify(bs[0]) === JSON.stringify(B(mine)), `no.3 a «Non ottimizzare» satin: kept whole and unchanged (${ans.doc.objects.map((o) => o.id).join(" ")})`);
  check(["A", "C"].every((id) => ans.doc.objects.some((o) => of(o) === id && (o as { span?: unknown }).span)), "no.3 the others still go by the route");

  // no.4
  check(!B(mine).locked, "no.4 not locked: picked, moved and changed as a free object (the program's lock checks read `locked` only)");

  // no.5
  const enc = new TextEncoder();
  const column = (a: Vec2, b: Vec2) => ({ ...satin("p", a[0], a[1], b[0], b[1], 1.5), thread: "filo" });
  const fontOf = (key: string, more: object) =>
    letteringFont(readFontFile(enc.encode(JSON.stringify({
      version: 1, content: "font", name: "x", threads: [], objects: [],
      font: { id: `org.example.${key}`, rev: 1, name: key, capHeight: 10, minScale: 0.5, maxScale: 2, space: 4, direction: "ltr", threads: [{ id: "filo", name: "", color: "#000000" }], ...more, glyphs: [..."ab"].map((name) => ({ name, advance: 6, objects: [column([2, 0], [2, -9])] })) },
      nova: { schemaVersion: 1, app: { name: "x", version: "1" } },
    }))), `nsd:${key}`);
  const marked = fontOf("pieno", { noOptimize: true });
  const plain = fontOf("normale", {});
  const spec = (font: string) => ({ ...DEFAULT_TEXT, group: "g", content: "ab", font, size: 10, anchor: [40, 40] as Vec2, thread: "filo", borderThread: "filo" }) as unknown as TextSpec;
  const born = await layoutLettering(spec("nsd:pieno"), marked);
  check(born.length > 0 && born.every((o) => o.nova?.noOptimize === true && !o.locked), `no.5 a font marked: born «Non ottimizzare» (${born.length} objects)`);
  const bornPlain = await layoutLettering(spec("nsd:normale"), plain);
  check(bornPlain.length > 0 && bornPlain.every((o) => o.nova?.noOptimize === undefined), "no.5 a font not marked: Libero");

  // no.6
  const toPlain = await layoutLettering(spec("nsd:normale"), plain, born);
  check(toPlain.every((o) => o.nova?.noOptimize === undefined), "no.6 to a font not marked: Libero, as the new font says");
  const toMarked = await layoutLettering(spec("nsd:pieno"), marked, bornPlain);
  check(toMarked.every((o) => o.nova?.noOptimize === true), "no.6 to a font marked: «Non ottimizzare», as the new font says");
  const chosen = setOptimize(docOf(born), { ids: born.map((o) => o.id), state: "free" }).objects;
  const kept = await layoutLettering(spec("nsd:pieno"), marked, chosen);
  check(kept.every((o) => o.nova?.noOptimize === undefined), "no.6 chosen by hand (Libero on a marked font): it stays Libero when the lettering is made again");
  const chosen2 = setOptimize(docOf(bornPlain), { ids: bornPlain.map((o) => o.id), state: "noOptimize" }).objects;
  const kept2 = await layoutLettering(spec("nsd:normale"), plain, chosen2);
  check(kept2.every((o) => o.nova?.noOptimize === true), "no.6 chosen by hand («Non ottimizzare» on a plain font): it stays so");
  // no.7
  const lockedPlain = setOptimize(docOf(bornPlain), { ids: bornPlain.map((o) => o.id), state: "locked" }).objects;
  const unlocked = setOptimize(docOf(lockedPlain), { ids: bornPlain.map((o) => o.id), state: "free" }).objects;
  check(unlocked.every((o) => !o.nova?.edited?.includes("noOptimize")), "no.7 Libero → Bloccato → Libero on a lettering: no choice about «Non ottimizzare» marked");
  const remade = await layoutLettering(spec("nsd:pieno"), marked, unlocked);
  check(remade.every((o) => o.nova?.noOptimize === true), "no.7 …so made again with a font marked: «Non ottimizzare», as the font says");
  const panel = readFileSync(path.join(process.cwd(), "src", "nova", "sequence", "SequencePanel.tsx"), "utf8");
  check(panel.includes('aria-label={t(`b.opt.${opt === "mixed" ? "mixed" : shown}.label`, { name })}') && t("b.opt.mixed.label", { name: "Fondo" }) === "In parte liberi: Fondo", "no.7 a mixed group read out as mixed");
  done("Non ottimizzare (B96, B100)");
})();
