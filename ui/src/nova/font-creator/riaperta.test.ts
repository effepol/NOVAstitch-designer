// Module q (rev 2808): a lettering is born with the numbers its file keeps.
//   q.256 with a font of the program, turned and on an arc: saved and opened again,
//         every number the same, and so the same stitches; in the design too, written and changed
// Uso: npm run test:match -- riaperta

import { readFileSync } from "node:fs";
import path from "node:path";
import { check, done } from "../core/testkit";
import { useStore } from "../../store";
import { generateText, DEFAULT_TEXT, type TextSpec } from "../../lib/text";
import { createTextAt, finishWriting, updateText } from "../../lib/textOps";
import { registerTextPass } from "../core/textPasses";
import { nsdBytes } from "../format/serialize";
import type { DesignObject } from "../../types";
import { authorsPass } from "./authorLetters";
import { wireAppEngine } from "./fontkit";
import { OUR, serveOurFonts } from "./ourFonts"; // module w (B48): our fonts in place of the Ink/Stitch ones

const g = globalThis as unknown as { fetch: (u: string) => Promise<Response> };
const f0 = g.fetch;
g.fetch = async (u: string) => (String(u).startsWith("/") ? new Response(readFileSync(path.join(process.cwd(), "public", u))) : f0(u));
serveOurFonts();
const S = () => useStore.getState();
const FONT = OUR.base;
/** The objects as they come back from the file. */
const again = (objects: DesignObject[]) => (JSON.parse(new TextDecoder().decode(nsdBytes({ ...S().doc, objects }))) as { objects: DesignObject[] }).objects;
const kept = (what: string, objects: DesignObject[]) => {
  const back = again(objects);
  const other = objects.findIndex((o, i) => JSON.stringify([o.paths, o.stitch, o.start, o.end]) !== JSON.stringify([back[i].paths, back[i].stitch, back[i].start, back[i].end]));
  check(objects.length > 0 && other < 0, `q.256 ${what}: as in its file (${objects.length} objects${other < 0 ? "" : `, not number ${other}`})`);
};

(async () => {
  await wireAppEngine();
  registerTextPass({ id: "k.rami", module: "k", pass: (spec, objects, ctx) => authorsPass(spec, objects, ctx) });
  const t = S().doc.threads[0]?.id ?? S().ensureThread("#1c2c66", "");
  const spec = (patch: Partial<TextSpec>): TextSpec => ({ ...DEFAULT_TEXT, group: "g", content: "Hoe", font: FONT, size: 17.3, thread: t, borderThread: t, anchor: [100 / 3, 50], rotation: 0, arc: 0, ...patch }) as TextSpec;
  kept("as its font sews it", await generateText(spec({})));
  kept("turned and on an arc", await generateText(spec({ rotation: 13, arc: 40 })));
  const group = await createTextAt([100 / 3, 50], "Hoe", { font: FONT, size: 17.3 });
  await finishWriting();
  kept("in the design", S().doc.objects.filter((o) => o.text?.group === group));
  await updateText(group, { size: 21.7 });
  await finishWriting();
  kept("…changed", S().doc.objects.filter((o) => o.text?.group === group));
  done("a lettering opened again");
})();
