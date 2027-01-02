// The technical report after «Optimise design» (Architect rev 2018–2019), technical builds only.
// t.1 0's part: the processor and memory from the app's main process first, else r's, else the browser's; the
//     build's version and commit always (injected at the build);
// t.2 the text: a title with the version and commit, one section per top-level field in a fixed order (r's extra
//     fields after), nested values as «a.b.c: value», short lists on one line;
// t.3 openTechReport: in a release (no technical build) nothing happens; with a window (here the tests' one) it
//     receives the completed report; the agreed fields all reach it;
// t.4 technical build = `draft` and `windows_exe_only` in build.yml with VITE_NOVA_TECH=1, no other option; vite.config.ts turns it into
//     __NOVA_TECH__; the window's code is loaded only past that check; the main process's command is registered;
// t.5 the window: title, the whole text, «Copy»; texts in Italian and British English;
// t.6 it opens after «Optimising…» and after «Apply anyway» has been answered.
// The release bundle without the window's code: checked by building (see the PR).

import { check as ok, done } from "./testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { TECH_BUILD, completeReport, openTechReport, setTechReportOpener, techReportText, type NovaTechReport } from "./techReport";
import { TechReportWindow } from "./techReportWindow";
import { afterAnyway, askApplyAnyway } from "./anyway";
import it from "./it.json";
import en from "./en.json";

const root = path.join(process.cwd(), "..");
const file = (...p: string[]) => readFileSync(path.join(root, ...p), "utf8");

/** A check named first, with what was found when it fails. */
const check = (msg: string, cond: boolean, found?: string) => ok(cond, cond || found === undefined ? msg : `${msg} (${found})`);

const sample = (): NovaTechReport => ({
  v: 1,
  machine: { logicalCores: 8, usedCores: 1, memoryGB: 8, os: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" },
  build: { version: "", commit: "" },
  design: { name: "GRAND HOTEL", objects: 14, columns: 52, threads: 3, stitchesBefore: 18234, stitchesAfter: 17980 },
  params: { rounds: 150, tries: 400, stall: 40, candidates: 12, sewThrough: 3, trimOver: 10, thresholds: { overMax: 1, sightMax: 3, touch: 0.9, nodeTol: 0.01 } },
  timing: { graphMs: 41, postmanMs: 2210, rounds: 150, bestRound: 87, candidatesMs: 950, planMeasureMs: 380, totalMs: 3650, engineCalls: 24, netMs: 410, outside: { engine: { n: 24, ms: 950 } } },
  before: { pieces: 3, piecesLen: 7.4, trims: 12, jumps: 5, sight: 21.5, overOk: 4.2, yellows: 2, reds: 0 },
  after: { pieces: 1, piecesLen: 2.1, trims: 9, jumps: 4, sight: 18, overOk: 3.9, yellows: 1, reds: 0 },
  verdict: { keep: "after", reds: [], winner: "stradaA" },
  sewnColumns: ["G1", "R1", "A1"],
});

void (async () => {
  // t.1
  const build = { version: "0.6.0", commit: "abc1234" };
  const fromApp = completeReport(sample(), { cpu: "Intel(R) Core(TM) i7-8565U CPU @ 1.80GHz", memoryGB: 15.5 }, { hardwareConcurrency: 4, deviceMemory: 4, userAgent: "UA" }, build);
  check("t.1 cpu and memory from the app's main process", fromApp.machine.cpu === "Intel(R) Core(TM) i7-8565U CPU @ 1.80GHz" && fromApp.machine.memoryGB === 15.5, JSON.stringify(fromApp.machine));
  check("t.1 r's cores and os stay", fromApp.machine.logicalCores === 8 && fromApp.machine.usedCores === 1 && fromApp.machine.os.startsWith("Mozilla"));
  const noApp = completeReport(sample(), null, { hardwareConcurrency: 4, deviceMemory: 4, userAgent: "UA" }, build);
  check("t.1 without the app: r's memory (the browser's), no cpu", noApp.machine.memoryGB === 8 && noApp.machine.cpu === undefined);
  const bare = sample();
  bare.machine = {} as NovaTechReport["machine"];
  const fromBrowser = completeReport(bare, { cpu: null, memoryGB: null }, { hardwareConcurrency: 4, deviceMemory: 4, userAgent: "UA" }, build);
  check(
    "t.1 nothing from r or the app: the browser's (hardwareConcurrency, deviceMemory, userAgent)",
    fromBrowser.machine.logicalCores === 4 && fromBrowser.machine.memoryGB === 4 && fromBrowser.machine.os === "UA" && fromBrowser.machine.usedCores === 1,
    JSON.stringify(fromBrowser.machine),
  );
  check("t.1 the build's version and commit", fromApp.build.version === "0.6.0" && fromApp.build.commit === "abc1234");

  // t.2
  const text = techReportText(fromApp);
  const lines = text.split("\n");
  check("t.2 the title with version and commit", lines[0] === "NOVAstitch Designer 0.6.0 (abc1234)", lines[0]);
  const heads = lines.filter((l) => l.startsWith("["));
  check("t.2 the sections in order, r's extra after", heads.join(" ") === "[build] [machine] [design] [params] [timing] [before] [after] [verdict]", heads.join(" "));
  for (const row of [
    "v: 1",
    "cpu: Intel(R) Core(TM) i7-8565U CPU @ 1.80GHz",
    "memoryGB: 15.5",
    "thresholds.overMax: 1",
    "thresholds.sightMax: 3",
    "postmanMs: 2210",
    "bestRound: 87",
    "candidatesMs: 950",
    "planMeasureMs: 380",
    "totalMs: 3650",
    "outside.engine.n: 24",
    "winner: stradaA",
    "reds: –",
    "sewnColumns: G1, R1, A1",
  ])
    check(`t.2 row «${row}»`, lines.includes(row));
  check("t.2 the text ends with a new line, nothing undefined", text.endsWith("\n") && !text.includes("undefined"));

  // t.3
  check("t.3 the tests are not a technical build", TECH_BUILD === false);
  let got: NovaTechReport | null = null;
  await openTechReport(sample());
  check("t.3 in a release nothing opens", got === null);
  setTechReportOpener((r) => void (got = r));
  await openTechReport(sample());
  setTechReportOpener(null);
  const g = got as NovaTechReport | null;
  check("t.3 the window receives the completed report", !!g && g.machine.os.startsWith("Mozilla") && g.verdict.winner === "stradaA");
  const agreed = ["v", "machine", "build", "design", "params", "timing", "before", "after", "verdict"];
  check("t.3 every agreed field reaches it", !!g && agreed.every((k) => k in g));
  check(
    "t.3 the timing per phase",
    !!g && ["graphMs", "postmanMs", "rounds", "bestRound", "candidatesMs", "planMeasureMs", "totalMs"].every((k) => typeof g.timing[k] === "number"),
  );

  // t.4
  const yml = file(".github", "workflows", "build.yml");
  check("t.4 build.yml: VITE_NOVA_TECH=1 with a draft of the .exe alone", /VITE_NOVA_TECH: \$\{\{ inputs\.draft && inputs\.windows_exe_only && '1' \|\| '' \}\}/.test(yml));
  check("t.4 build.yml: no option of its own", !/tech_report|technical_report/.test(yml));
  const vite = file("ui", "vite.config.ts");
  check("t.4 vite.config.ts: __NOVA_TECH__ only from VITE_NOVA_TECH=1", vite.includes('__NOVA_TECH__: JSON.stringify(process.env.VITE_NOVA_TECH === "1")'));
  check("t.4 vite.config.ts: version and commit", vite.includes("__NOVA_BUILD__: JSON.stringify({ version: pkg.version, commit })"));
  const tr = file("ui", "src", "nova", "core", "techReport.ts");
  const guard = tr.indexOf("if (!TECH_BUILD || typeof document");
  check("t.4 the window's code only past the technical-build check", guard > 0 && tr.indexOf('import("./techReportWindow")') > guard && !/^import .*techReportWindow/m.test(tr));
  const lib = file("src-tauri", "src", "lib.rs");
  check("t.4 the main process's command is registered", lib.includes("nova_machine::nova_machine_info"));

  // t.5
  const html = renderToStaticMarkup(createElement(TechReportWindow, { text, onClose: () => {} }));
  check("t.5 the window: title, text, Copy", (html.includes(it["core.tech.title"]) || html.includes(en["core.tech.title"])) && html.includes("totalMs: 3650") && html.includes('data-nova-anchor="core.tech.copy"'));
  check("t.5 the window is marked data-nova", html.includes('data-nova="core"'));
  check("t.5 Italian", it["core.tech.title"] === "Rapporto tecnico" && it["core.tech.copy"] === "Copia");
  check("t.5 British English", en["core.tech.title"] === "Technical report" && en["core.tech.copy"] === "Copy");
  check("t.5 the messages after Copy", !!it["core.tech.copied"] && !!en["core.tech.copied"] && !!it["core.tech.copy_failed"] && !!en["core.tech.copy_failed"]);

  // t.6
  let settled = false;
  await afterAnyway().then(() => (settled = true));
  check("t.6 with no «Apply anyway» window it does not wait", settled);
  check("t.6 without a document «Apply anyway» is a toast and false", (await askApplyAnyway("x")) === false);
  const win = file("ui", "src", "nova", "core", "techReportWindow.tsx");
  const a = win.indexOf("await afterProgress()");
  const b = win.indexOf("await afterAnyway()");
  check("t.6 the window waits for «Optimising…», then «Apply anyway»", a > 0 && b > a);
  done("technical report");
})();
