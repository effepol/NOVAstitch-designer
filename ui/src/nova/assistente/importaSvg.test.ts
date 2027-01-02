// Module p, rev 2357: import_svg (module m's m.file.importSvg, #503), through the bridge as the model calls it.
//  im.1 without user_confirmed: refused, no window, the design as it was
//  im.2 a path in the arguments: refused (the model gives no file), no window
//  im.3 the window closed without a file: imported false, nothing changed, no Undo step
//  im.4 an SVG: the window with the SVG filter only; the shapes not digitized are tracciati («none») with suggested,
//       the Ink/Stitch one keeps its stitch; one Undo step; the message says to propose and ask
//  im.5 read_design: stitch none and suggested on the tracciati
//  im.6 set_stitch with the suggested style, after the user's yes: the tracciato gets its stitch, one Undo step
//  im.7 an SVG larger than the hoop: inside_hoop false, the message says to propose centring or reducing
//  Undo all the way: the design as it was

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { importSvg as wasmImportSvg, initSync } from "../../wasm/pkg/filum_wasm";
import { engine } from "../../engine/client";
import { emptyDoc, useStore } from "../../store";
import { installFilumCommands } from "../core/filumCommands";
import { setLanguage } from "../core/i18n";
import { registerImportSvgCommand, setSvgPicker } from "../satin-tools/importaSvg";
import { handleRequest, type Gate, type WindowReply } from "./bridge";
import { installTools } from "./install";

initSync({ module: readFileSync(path.join(process.cwd(), "src", "wasm", "pkg", "filum_wasm_bg.wasm")) });
(engine as unknown as { importSvg: (t: string) => Promise<unknown> }).importSvg = async (text: string) => JSON.parse(wasmImportSvg(text));

const SVG = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkstitch="http://inkstitch.org/namespace" width="100mm" height="100mm" viewBox="0 0 100 100">
  <rect id="quadro" inkstitch:fill_method="tatami_fill" x="10" y="10" width="30" height="20" fill="#ff0000"/>
  <path id="foglia" d="M 20 50 C 35 25 65 25 80 50 C 65 75 35 75 20 50 Z" fill="#2e8b57"/>
  <path id="linea" d="M 10 80 L 80 80" fill="none" stroke="#0000ff" stroke-width="0.5"/>
</svg>`;
const BIG = `<svg xmlns="http://www.w3.org/2000/svg" width="300mm" height="300mm" viewBox="0 0 300 300">
  <rect id="grande" x="0" y="0" width="300" height="280" fill="#336699"/>
</svg>`;

async function main() {
  setLanguage("it");
  installFilumCommands();
  registerImportSvgCommand();
  installTools();
  const asked: unknown[] = [];
  let file: string | null = null;
  setSvgPicker(async (filters) => {
    asked.push(filters);
    return file === null ? null : { name: "prova.svg", path: null, bytes: new TextEncoder().encode(file) };
  });
  const gate: Gate = { switchOn: () => true, askConsent: async () => true, dragging: () => false, inProgram: true };
  let n = 0;
  const call = (tool: string, args: Record<string, unknown> = {}) => handleRequest({ id: ++n, tool, args }, gate);
  const result = (r: WindowReply) => (r.ok ? (r.result as Record<string, any>) : null);
  const why = (r: WindowReply) => (r.ok ? JSON.stringify(r.result).slice(0, 300) : `${r.code}: ${r.reason}`);
  const S = () => useStore.getState();
  const json = () => JSON.stringify(S().doc);
  S().setDoc({ ...emptyDoc(), hoop: { ...emptyDoc().hoop, width: 100, height: 100 } }, { history: false });
  S().set({ past: [], future: [], selection: [] });
  const first = json();

  // im.1
  let r = await call("import_svg", { user_confirmed: false });
  check(!r.ok && r.code === "needs_confirmation" && /chiedi prima all'utente/.test(r.reason) && asked.length === 0 && json() === first, `im.1 without the user's yes: refused, no window (${why(r)})`);

  // im.2
  r = await call("import_svg", { user_confirmed: true, path: "/home/altro.svg" });
  check(!r.ok && asked.length === 0 && json() === first, `im.2 a path from the model: refused, no window (${why(r)})`);

  // im.3
  r = await call("import_svg", { user_confirmed: true });
  check(result(r)?.imported === false && /Non riprovare da solo/.test(result(r)!.message) && asked.length === 1 && json() === first && S().past.length === 0, `im.3 window closed without a file: imported false, nothing changed (${why(r)})`);

  // im.4
  file = SVG;
  r = await call("import_svg", { user_confirmed: true });
  const o = result(r);
  const by = (name: string) => (o?.objects as any[] | undefined)?.find((x) => x.name === name);
  check(JSON.stringify((asked[1] as { extensions: string[] }[]).map((f) => f.extensions)) === '[["svg"]]', `im.4 the window with the SVG filter only (${JSON.stringify(asked[1])})`);
  check(o?.imported === true && o.objects.length === 3 && S().past.length === 1, `    three objects, one Undo step (${why(r)})`);
  check(by("foglia")?.stitch === "none" && by("foglia")?.suggested?.stitch === "fill" && by("linea")?.stitch === "none" && !!by("linea")?.suggested && by("quadro")?.stitch === "fill" && !by("quadro")?.suggested, `    foglia and linea tracciati with suggested, quadro (Ink/Stitch) keeps its fill (${JSON.stringify(o?.objects)})`);
  check(o?.inside_hoop === true && /2 come tracciati/.test(o!.message) && /proponi all'utente/.test(o!.message) && /solo dopo il suo sì/.test(o!.message), `    on the hoop; the message: propose and ask (${o?.message})`);

  // im.5
  const d = result(await call("read_design"))!;
  const leaf = (d.objects as any[]).find((x) => x.name === "foglia");
  check(leaf?.stitch === "none" && leaf.style === null && leaf.suggested?.stitch === "fill" && typeof leaf.suggested.style === "string", `im.5 read_design: stitch none, suggested (${JSON.stringify(leaf?.suggested)})`);

  // im.6
  r = await call("set_stitch", { ids: [leaf.id], style: leaf.suggested.style });
  const now = S().doc.objects.find((x) => x.id === leaf.id)!;
  check(r.ok && now.stitch.type === "fill" && S().past.length === 2, `im.6 set_stitch with the suggested style: the tracciato is a fill, one Undo step (${why(r)})`);
  const again = (result(await call("read_design"))!.objects as any[]).find((x) => x.id === leaf.id);
  check(again.stitch === "fill" && !again.suggested, "    read_design: no suggested once it has a stitch");

  // im.7
  file = BIG;
  r = await call("import_svg", { user_confirmed: true });
  check(result(r)?.imported === true && result(r)!.inside_hoop === false && /fuori dal telaio/.test(result(r)!.message) && /centrare o ridurre/.test(result(r)!.message), `im.7 larger than the hoop: inside_hoop false, propose centring or reducing (${why(r)})`);

  while (S().past.length) await call("undo");
  check(json() === first, "Undo all the way: the design as it was");
  done("assistente/importaSvg");
}
void main();
