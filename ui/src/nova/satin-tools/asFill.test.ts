// m.split.apply with asFill (module p, the Assistito's phase 3, plan #300): a closed shape without
// its fill (running stitch, a satin) becomes the «Dividi e dirigi» group as if it had had the fill
// a new object gets, in one undo step. Without the option nothing changes.

import { check, done } from "../core/testkit";
import { useStore, emptyDoc } from "../../store";
import type { DesignObject, SplitGroup, StitchDocument, StitchParams, SubPath } from "../../types";
import { runCommand } from "../core/commands";
import { registerSatinToolCommands } from "./commands";
import { asFillDoc } from "./split";
import { K_CUTS, K_OUT, shape } from "./fixtures";

const off = registerSatinToolCommands();
const s = () => useStore.getState();
const doc = () => s().doc;
const THREADS = [{ id: "T1", name: "Rosso", color: "#cc0000", brand: "", code: "" }];
const groups = (d: StitchDocument = doc()): SplitGroup[] => d.nova?.splitGroups ?? [];
const K = shape("k", [K_OUT]);
const RUNNING = { type: "running", length: 2.5 } as unknown as StitchParams;
const withStitch = (stitch: StitchParams, paths: SubPath[] = K.paths): DesignObject => ({ ...K, paths, stitch });
const start = (o: DesignObject) => s().setDoc({ ...emptyDoc(), threads: THREADS, objects: [o] });
/** What the group's satins and links are, without their ids. */
const made = (d: StitchDocument = doc()) => JSON.stringify(d.objects.map((o) => ({ paths: o.paths, stitch: o.stitch, thread: o.thread })));

// the fill a new object gets, on the same shape: the group to match
start(withStitch(RUNNING));
const fill = asFillDoc(doc(), "k")!.objects[0];
check(fill.stitch.type === "fill" && JSON.stringify(fill.paths) === JSON.stringify(K.paths), "asFillDoc: the same shape, with a fill");
start(fill);
runCommand("m.split.apply", { id: "k", cuts: K_CUTS, directions: [] });
const want = made();
const wantGroup = groups()[0];
check(!!wantGroup && wantGroup.pieceIds.length === 5, "the «k» with its fill: five satins");

// a running-stitch shape, with asFill
start(withStitch(RUNNING));
const before = doc();
runCommand("m.split.apply", { id: "k", cuts: K_CUTS, directions: [], asFill: true });
check(made() === want, "running stitch, asFill: the same satins and links as with the fill");
const g = groups()[0];
check(!!g && g.source.stitch.type === "fill" && JSON.stringify(g.source.stitch) === JSON.stringify(fill.stitch), "…the group keeps the shape as a fill");
check(JSON.stringify(g?.source.paths) === JSON.stringify(K.paths), "…its outline as it was");
s().undo();
check(doc() === before || made(doc()) === made(before), "one Annulla: the running-stitch shape is back");
s().redo();
runCommand("m.split.edit", { group: groups()[0].id, cuts: K_CUTS.slice(0, -1), rungs: [] });
check(groups()[0]?.source.stitch.type === "fill" && groups()[0].pieceIds.length < 5, "the group is changed again like any other");

// a satin shape (closed) with asFill: its paths as a fill, not its column's outline
start(withStitch({ ...shape("k", [K_OUT]).stitch, type: "satin", width: 2 } as unknown as StitchParams));
runCommand("m.split.apply", { id: "k", cuts: K_CUTS, directions: [], asFill: true });
check(made() === want, "a satin shape, asFill: the same group as with the fill");

// an outline drawn open whose ends meet counts as closed
const ring = K.paths[0];
const open: SubPath = { closed: false, nodes: [...ring.nodes, { p: ring.nodes[0].p }] };
start(withStitch(RUNNING, [open]));
runCommand("m.split.apply", { id: "k", cuts: K_CUTS, directions: [], asFill: true });
check(made() === want, "an outline whose ends meet: closed, the same group");

// an outline really open: nothing changes
const apart: SubPath = { closed: false, nodes: ring.nodes };
start(withStitch(RUNNING, [apart]));
const still = doc();
runCommand("m.split.apply", { id: "k", cuts: K_CUTS, directions: [], asFill: true });
check(doc() === still || made() === made(still), "an open outline: nothing changes");
check(!groups().length, "…and no group");

// a fill with asFill: as without
start(fill);
runCommand("m.split.apply", { id: "k", cuts: K_CUTS, directions: [], asFill: true });
check(made() === want, "a fill with asFill: as without");

// without the option, as before: the running-stitch shape split as it is, the record keeping it
start(withStitch(RUNNING));
runCommand("m.split.apply", { id: "k", cuts: K_CUTS, directions: [] });
check(groups()[0]?.source.stitch.type === "running", "without asFill: as before (the record keeps the running stitch)");

off();
done("m.split.apply with asFill: a shape without its fill split as if it had it");
