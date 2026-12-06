// Module p, P6: STRUMENTI.md (the list of tools for module w) is the text made from strumenti.json, so the
// list in the manual and what the model sees cannot drift apart. UPDATE=1 rewrites the file.

import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { check, done } from "../core/testkit";
import { TOOLS } from "./catalogue";
import { toolListMarkdown } from "./toolList";

const file = path.resolve(process.cwd(), "src/nova/assistente/STRUMENTI.md");
const text = toolListMarkdown();
// (process.env is not in the tests' declared types)
const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env ?? {};
if (env.UPDATE === "1") writeFileSync(file, text);
const saved = readFileSync(file, "utf8");
check(saved === text, "STRUMENTI.md is the list made from strumenti.json (UPDATE=1 to rewrite it)");
check(TOOLS.every((t) => saved.includes(`## \`${t.name}\` — ${t.title}`)), "every tool has its section");
check(saved.includes("| `scale_percent` | number | no | min 1; max 1000 |") && saved.includes("uno di: `rect`, `ellipse`, `polygon`, `star`, `path`"), "with its limits and valid values");
done("assistente/toolList");
