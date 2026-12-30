// The trims a lettering puts by itself are marked, those of the person never are (rev 2648, 3102); the mark is in the file.
import { check, done } from "./testkit";
import type { DesignObject } from "../../types";
import { carryOver } from "../../lib/textSettle";
import { readProject } from "../format/read";
import { nsdBytes } from "../format/serialize";
import { emptyDoc, useStore } from "../../store";
import { setLink, setTrimAfter } from "../sequence/commands";
import { isLetteringTrim, letteringTrims } from "./letteringTrims";

const same = (what: string, got: unknown, want: unknown) => check(got === want, `${what} (${String(got)})`);

const piece = (id: string, letter: number, trimAfter: boolean, x: number): DesignObject =>
  ({ id, name: id, thread: "t", visible: true, locked: false, trimAfter, stopAfter: false, paths: [{ closed: false, nodes: [{ p: [x, 0] }, { p: [x, 10] }] }], stitch: { type: "running", length: 2.5 }, text: { group: "g", letter, content: "ii" } }) as unknown as DesignObject;
// two letters, each with its body, a trim, its dot
const laid = [piece("a", 1, true, 0), piece("b", 1, false, 1), piece("c", 2, true, 5), piece("d", 2, false, 6)];
const marks = (objs: readonly DesignObject[]) => objs.map((o) => (o.trimAfter ? (isLetteringTrim(o) ? "scritta" : "persona") : "-")).join(" ");
const spec = laid[0].text!;

const made = letteringTrims(laid, spec);
same("the lettering's own", marks(made), "scritta - scritta -");
const asked = laid.map((o) => (o.id === "b" ? { ...o, trimAfter: true } : o));
same("asked for in «Trims»", marks(letteringTrims(asked, { ...spec, trims: "letter" })), "scritta persona scritta -");
same("asked for in «Between letters»", marks(letteringTrims(asked, { ...spec, nova: { link: "trim" } })), "scritta persona scritta -");

const doc = { ...emptyDoc(), objects: made };
const read = readProject("Scritta.nsd", nsdBytes(doc)).doc;
same("saved and opened again", marks(read.objects), "scritta - scritta -");

const off = setTrimAfter(doc, { id: "a", value: false });
same("taken off and put back by hand: the person's", marks(setTrimAfter(off, { id: "a", value: true }).objects), "persona - scritta -");
same("the same from the connection", marks(setLink(setLink(doc, { id: "a", link: "join" }), { id: "a", link: "trim" }).objects), "persona - scritta -");
useStore.setState({ doc });
useStore.getState().updateObject("c", { trimAfter: false });
useStore.getState().updateObject("c", { trimAfter: true });
same("the same from the properties", marks(useStore.getState().doc.objects), "scritta - persona -");

const mine = setTrimAfter(setTrimAfter(off, { id: "a", value: true }), { id: "b", value: true }).objects;
same("laid out again: the person's stay theirs", marks(carryOver(mine, made, made.map((o) => ({ ...o, id: `${o.id}2` })))), "persona persona scritta -");
same("…and one taken off stays off, with no mark", JSON.stringify(carryOver(off.objects, made, made)[0]).includes("letteringTrim"), false);
done("letteringTrims");
