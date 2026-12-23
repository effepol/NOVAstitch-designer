// Module r: the name of the passages that Ottimizza makes (b, build 8ad8801): « · passage» in English, « · passaggio» in
// Italian, from the key r.passage, never written by hand (gruppo.ts: the end's passage and visitObjects' links;
// postman.ts: strada A's passages). The worker of strada A gets the user's language with the design.
// - pn.1 English: no object made by Ottimizza is called «… · passaggio»; each passage is «<name> · passage»;
// - pn.2 Italian: the same objects «<name> · passaggio»;
// - pn.3 the client sends the language to the worker.

import { check, done } from "../core/testkit";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { emptyDoc } from "../../store";
import { fillRect, satin } from "../font-creator/fontkit";
import { StitchEngine } from "../../wasm/pkg/filum_wasm";
import { optimizeDesignAWith, type StradaAEngine } from "./stradaAEngine";
import { groupRoute, visitObjects, type GroupVisit } from "./gruppo";
import { getLanguage, setLanguage } from "../core/i18n";
import { optimizeDesignAInWorker } from "./stradaAClient";
import { PROGRAM_SEARCH } from "./params";

const eng = new StitchEngine() as unknown as StradaAEngine;
const RED = { id: "k1", name: "Rosso", color: "#cc0000", brand: "", code: "" };
const BLUE = { id: "b", name: "Blu", color: "#0033aa", brand: "", code: "" };

// strada A (postman.ts): two red columns 30 mm apart under a blue fill sewn after: the way between them is a passage
const sA: StitchDocument = {
  ...emptyDoc(),
  threads: [RED, BLUE],
  objects: [{ ...satin("C1", 10, 10, 10, 30, 3), thread: "k1" }, { ...satin("C2", 40, 10, 40, 30, 3), thread: "k1" }, { ...fillRect("F", 0, 0, 50, 40, 0), thread: "b" }] as DesignObject[],
};
// the group (gruppo.ts): a T with E on the outline off the route's last node (gr.10), so a last passage
const docOf = (objects: DesignObject[]): StitchDocument => ({ ...emptyDoc(), objects: objects.map((o) => ({ ...o, thread: emptyDoc().threads[0]?.id ?? o.thread })) });
const T = docOf([satin("stem", 5, 0, 5, 10, 2), satin("bar", 0, 10, 10, 10, 2)]);
const E: Vec2 = [9, 11];

const made = () => {
  const a = optimizeDesignAWith(eng, sA, PROGRAM_SEARCH).doc.objects;
  const g = groupRoute(T, ["stem", "bar"], eng, { end: E, endExact: true })?.objects ?? [];
  // visitObjects: a route's link between two visits, written back as a passage
  const v = visitObjects(T, [{ id: "stem", from: [5, 0], to: [5, 10], underlay: "own" }, { id: "bar", from: [0, 10], to: [10, 10], underlay: "own" }] as GroupVisit[], [[], [[[5, 10], [0, 10]]]]);
  return [...a, ...g, ...v].filter((o) => /-rp\d+$/.test(o.id));
};
const was = getLanguage();

setLanguage("en");
const en = made();
const fromA = en.filter((o) => !/^(stem|bar)/.test(o.id)).length, fromG = en.length - fromA;
check(fromA > 0 && fromG > 0 && en.every((o) => o.name.endsWith(" · passage")) && !en.some((o) => /passaggio/.test(o.name)), `pn.1 English: passages «… · passage», none «passaggio» (strada A ${fromA}, group ${fromG}: ${en.map((o) => o.name).join(" | ")})`);

setLanguage("it");
const it = made();
check(it.length === en.length && it.every((o) => o.name.endsWith(" · passaggio")), `pn.2 Italian: «… · passaggio» (${it.map((o) => o.name).join(" | ")})`);
setLanguage(was);

// pn.3 the client gives the worker the language
{
  const sent: { lang?: string }[] = [];
  class StandIn {
    onmessage: ((e: { data: unknown }) => void) | null = null;
    onerror: ((e: { message: string }) => void) | null = null;
    constructor(public url: URL | string) {}
    postMessage(data: { lang?: string }) {
      sent.push(data);
      setTimeout(() => this.onmessage?.({ data: { ok: false, error: "prova" } }), 0);
    }
    terminate() {}
  }
  const old = (globalThis as { Worker?: unknown }).Worker;
  (globalThis as unknown as { Worker: unknown }).Worker = StandIn;
  setLanguage("en");
  void optimizeDesignAInWorker(sA).catch(() => {}).then(async () => {
    setLanguage("it");
    await optimizeDesignAInWorker(sA).catch(() => {});
    setLanguage(was);
    (globalThis as { Worker?: unknown }).Worker = old;
    check(sent.length === 2 && sent[0].lang === "en" && sent[1].lang === "it", `pn.3 the worker gets the language (${sent.map((s) => s.lang).join(", ")})`);
    done("passaggioNome");
  });
}
