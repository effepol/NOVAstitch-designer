// nova.guides is in the .nsd standard (nsd-format 778a596, SPEC §8, rev 2360; B9): the comments say so, and no
// longer «not in the standard».

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";

const read = (f: string) => readFileSync(path.resolve(process.cwd(), f), "utf8");
const guide = read("src/nova/satin-tools/guide.ts");
const types = read("src/types.ts");
const block = types.slice(types.lastIndexOf("/**", types.indexOf("guides?: NovaGuide[]")), types.indexOf("guides?: NovaGuide[]"));
check(!/not in the \.nsd standard/.test(guide) && /in the \.nsd standard \(SPEC §8/.test(guide), "gs.1 guide.ts: nova.guides is in the standard (SPEC §8)");
check(!/no field of\s*\*?\s*the \.nsd standard/.test(block) && /SPEC §8/.test(block), "gs.2 types.ts: nova.guides is in the standard (SPEC §8)");
check(!/proposed for the standard/.test(guide), "gs.3 guide.ts: the incomplete guides' rule is the standard's, no longer a proposal");
done("guide nello standard");
