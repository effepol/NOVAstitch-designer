// Contract rev 1906 / 1907 (module 0): jumps without trim between shapes, an
// engine option off by default. The two machine values have their rows in the
// Machine section (marked "core"), their texts in both catalogs and their types.

import { check, done } from "./testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import en from "./en.json";
import it from "./it.json";

const root = path.resolve(process.cwd(), "..");
const read = (f: string) => readFileSync(path.join(root, f), "utf8");
const ui = read("ui/src/components/MachineSettings.tsx");
const types = read("ui/src/types.ts");
const keys = ["core.machine.jump_up_to", "core.machine.jump_up_to_title", "core.machine.jump_lock_over", "core.machine.jump_lock_over_title"];

check(/jumpUpTo\?: number;/.test(types) && /jumpLockOver\?: number;/.test(types), "types: jumpUpTo, jumpLockOver (optional, off when unset)");
const block = ui.slice(ui.indexOf("jumps without a trim between shapes"), ui.indexOf("jumps without a trim between shapes") + 1200);
check(/<span data-nova="core"/.test(block) && block.includes('coreT("core.machine.jump_up_to")') && block.includes('coreT("core.machine.jump_lock_over")'), "the two rows are marked core and use the core catalog");
check(/value=\{m\.jumpUpTo \?\? 0\}/.test(block) && /\(m\.jumpUpTo \?\? 0\) > 0 &&/.test(block), "off (0) by default; the lock row shows only when it is on");
check(ui.indexOf("jumps without a trim between shapes") > ui.indexOf("trimDistance: v"), "after «Trim jumps over»");
for (const k of keys) check(typeof (en as Record<string, string>)[k] === "string" && typeof (it as Record<string, string>)[k] === "string", `text ${k} in en and it`);
check((it as Record<string, string>)["core.machine.jump_up_to"] === "Salti senza rasafilo fino a", "the Italian name r proposed");

done("salti senza rasafilo fra forme");
