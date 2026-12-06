// Delete (Canc) for a module's drawing tool (05/12, for module m's «Direzioni», Dividi e dirigi): a tool that asks
// for it (deleteKey: true) gets "Delete"; if it does not use it, it gets "Backspace" as before. A tool that does
// not ask (module d's manual stitch, module m's two-rail satin) gets "Backspace" only, exactly as before.

import { check, done } from "./testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { registerDrawingTool, toolDeleteKey, toolKey, type ToolKey } from "./registry";

const src = (...p: string[]) => readFileSync(path.join(process.cwd(), "src", ...p), "utf8");
const Icon = () => null;
const got: string[] = [];
const tool = (id: string, uses: ToolKey[], deleteKey?: boolean) =>
  registerDrawingTool({ id, module: "test", label: id, icon: Icon, onPointer: () => {}, ...(deleteKey ? { deleteKey } : {}), onKey: (k) => (got.push(`${id}:${k}`), uses.includes(k)) });

// a tool that uses Delete
const off1 = tool("test.usesDelete", ["Delete", "Backspace"], true);
got.length = 0;
check(toolDeleteKey("test.usesDelete") && got.join() === "test.usesDelete:Delete", "a tool that uses Delete gets «Delete», and only that");

// a tool that asks for Delete but does not use it this time: Backspace, as before
const off2 = tool("test.notNow", ["Backspace"], true);
got.length = 0;
check(toolDeleteKey("test.notNow") && got.join() === "test.notNow:Delete,test.notNow:Backspace", "a tool that does not use it gets it again as «Backspace»");

// a tool that does not ask (as the ones registered today): Backspace only, as before
const off3 = tool("test.old", ["Backspace"]);
got.length = 0;
check(toolDeleteKey("test.old") && got.join() === "test.old:Backspace", "a tool that does not ask for Delete gets «Backspace» only (as today)");
const off4 = tool("test.none", []);
got.length = 0;
check(!toolDeleteKey("test.none") && got.join() === "test.none:Backspace", "unused: false, as toolKey(«Backspace») was");
check(!toolDeleteKey("nobody") && !toolKey("nobody", "Delete"), "no such tool: false");
[off1, off2, off3, off4].forEach((f) => f());

// the canvas uses it; today's tools do not ask (their onKey takes any other key as Enter)
const canvas = src("canvas", "Canvas.tsx");
check(/if \(e\.key === "Delete" \? toolDeleteKey\(st\.tool\) : toolKey\(st\.tool, e\.key\)\) \{/.test(canvas) && !/e\.key === "Delete" \? "Backspace"/.test(canvas), "Canvas.tsx: Delete through toolDeleteKey, the other keys as before");
// module d's manual stitch does not ask (module m's satin tools: its own test, direzioni.test.ts, says which ask: m.split and
// m.directions do, m.twoRails does not)
check(!/deleteKey/.test(src("nova", "needle-path", "manualTool.ts")), "manualTool.ts: does not ask for Delete, so it works exactly as before");

done("tasto Canc per gli strumenti dei moduli");
