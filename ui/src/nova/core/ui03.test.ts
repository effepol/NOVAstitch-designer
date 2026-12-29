// Interface of 0.3, module 0's registry (the human decision-maker, 02/12; tests i3.2, i3.4, i3.5):
// i3.4 the left panel: fixed tabs Sequence and Issues; the other panels open from
//      their View menu item, after Issues, with a ×, remembered at the next start;
//      a panel with openWithTool opens when its tool is chosen;
// i3.2 «New hoop» always, «Edit hoop» only for the user's hoop (registerHoopEditor);
// i3.5 the modules' buttons in the title bar, left of Optimise and Export, in the
//      order grid, target, start and end, connections, needle path, cross.

import { check, done } from "./testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { emptyDoc, useStore } from "../../store";
import { activateDrawingTool, bottomBarButtons, hoopEditor, menuItems, panelFixed, panels, registerDrawingTool, registerHoopEditor, registerPanel, registerToolbarButton, topBarButtons } from "./registry";
import { closePanel, isPanelOpen, loadOpenPanels, OPEN_PANELS_PREF, openPanel, openPanelIds } from "./openPanels";
import { openPrefs, type PrefsStore } from "./prefs";
import { HoopEditorButtons } from "./HoopEditorButtons";
import { registerHoopGroup } from "./hoopChoice";
import { OutlinePanel } from "../../components/Panels";
import { TitleBar } from "../../components/Bars";
import { setLanguage } from "./i18n";

setLanguage("en");
const src = (...p: string[]) => readFileSync(path.join(process.cwd(), "src", ...p), "utf8");
const Icon = () => null;
const files = new Map<string, string>();
const memory: PrefsStore = {
  read: async (n) => files.get(n) ?? null,
  write: async (n, t) => void files.set(n, t),
  rename: async (a, b) => {
    files.set(b, files.get(a)!);
    files.delete(a);
  },
};
const serve = () => Object.assign(useStore.getInitialState(), { doc: useStore.getState().doc, outlineTab: useStore.getState().outlineTab });
const outline = () => {
  serve();
  return renderToStaticMarkup(createElement(OutlinePanel, { side: "left", mainRef: { current: null } as never }));
};
const tabsOf = (html: string) => [...html.matchAll(/role="tab"[^>]*?(?:data-nova="([a-z0-9]+)")?[^>]*?(?:aria-label|title)="([^"]+)"/g)].map((m) => m[2]);

(async () => {
  // --- i3.4 the left panel
  registerPanel({ id: "b.sequence", module: "b", title: "b.title", icon: Icon, render: () => "SEQ" });
  registerPanel({ id: "g.lessons", module: "g", title: "g.panel.title", order: 60, icon: Icon, render: () => "LEZIONI" });
  registerPanel({ id: "m.split", module: "m", title: "m.split.panel.title", order: 70, openWithTool: "m.split", render: () => "DIVIDI" });
  registerDrawingTool({ id: "m.split", module: "m", label: "m.split", icon: Icon, onPointer: () => {} });
  check(panelFixed(panels().find((p) => p.id === "b.sequence")!) && !panelFixed(panels().find((p) => p.id === "g.lessons")!), "b.sequence is fixed (the human decision-maker's decision); the other panels are not");

  await (async () => {
    loadOpenPanels(await openPrefs(memory));
  })();
  useStore.setState({ doc: emptyDoc(), outlineTab: "b.sequence" });
  let html = outline();
  check(html.includes('aria-label="' + "Sequence") || html.includes('data-nova="b"'), "at start: the Sequence tab");
  check(!html.includes("ptab-close") && openPanelIds().length === 0, "at start: only Sequence and Issues (no module panel open)");
  check(html.indexOf('data-nova="b"') < html.indexOf(">Issues<") || html.indexOf('data-nova="b"') < html.indexOf("Issues"), "Sequence before Issues");

  const item = menuItems().find((i) => i.id === "g.lessons.open");
  check(!!item && item.menu === "View" && item.label === "g.panel.title" && item.module === "g" && item.checked?.() === false, "the View menu has an item for every panel that is not fixed (Lessons), unchecked");
  check(!menuItems().some((i) => i.id === "b.sequence.open"), "none for the fixed Sequence");
  item!.run();
  check(isPanelOpen("g.lessons") && useStore.getState().outlineTab === "g.lessons" && item!.checked?.() === true, "the menu item opens Lessons and shows it; now checked");
  html = outline();
  const issuesAt = html.indexOf("Issues");
  const lessonsAt = html.indexOf('data-nova="g"');
  check(lessonsAt > issuesAt && issuesAt > 0, "Lessons sits after Issues");
  check(/data-nova="core" class="ptab-close"/.test(html), "with a × (module 0's, marked)");
  check(html.includes("LEZIONI"), "its content is shown");
  await new Promise((r) => setTimeout(r, 10));
  check(JSON.parse(files.get("nova-prefs.json") ?? "{}").values?.[OPEN_PANELS_PREF]?.join() === "g.lessons", "the open panels are saved in the settings");

  // the program closed and opened again: the settings read anew
  loadOpenPanels(await openPrefs(memory));
  check(isPanelOpen("g.lessons") && openPanelIds().join() === "g.lessons", "i3.4 at the next start Lessons is there");

  closePanel("g.lessons");
  check(!isPanelOpen("g.lessons") && useStore.getState().outlineTab === "issues", "the × closes it; Issues is shown");
  await new Promise((r) => setTimeout(r, 10));
  check(JSON.parse(files.get("nova-prefs.json")!).values[OPEN_PANELS_PREF].length === 0, "closed: saved closed");
  check(!outline().includes('data-nova="g"'), "closed: no Lessons tab");

  activateDrawingTool("m.split");
  check(isPanelOpen("m.split") && useStore.getState().outlineTab === "m.split", "choosing the split tool opens Split and direct (openWithTool)");
  activateDrawingTool("select");
  openPanel("b.sequence");
  check(!isPanelOpen("b.sequence"), "a fixed panel is never «opened» or closed");
  closePanel("m.split");

  // --- i3.2 the hoop editor
  check(renderToStaticMarkup(createElement(HoopEditorButtons)) === "", "no hoop editor registered: no buttons");
  const calls: string[] = [];
  const offHoop = registerHoopEditor({ module: "a", newHoop: () => calls.push("new"), editHoop: (id) => calls.push(`edit:${id}`) });
  let dup = "";
  try {
    registerHoopEditor({ module: "x", newHoop: () => {}, editHoop: () => {} });
  } catch (e) {
    dup = (e as Error).message;
  }
  check(dup.includes('"a"') && dup.includes('"x"'), "only one hoop editor, a second is refused naming both modules");
  useStore.setState({ doc: emptyDoc() });
  serve();
  let hb = renderToStaticMarkup(createElement(HoopEditorButtons));
  check(hb.includes("New hoop") && !hb.includes("Edit hoop") && /data-nova="core"/.test(hb), "a hoop of the machines: «New hoop» only");
  useStore.setState({ doc: { ...emptyDoc(), nova: { schemaVersion: 1, hoopRef: { id: "h1", name: "Mio" } } as never } });
  serve();
  hb = renderToStaticMarkup(createElement(HoopEditorButtons));
  check(hb.includes("New hoop") && !hb.includes("Edit hoop"), "a hoopRef to a hoop no longer in the user's list: «New hoop» only (build 0.3.0-3, item 5)");
  const offGroup = registerHoopGroup({ id: "a.mine", module: "a", label: "a.mine", list: () => [{ id: "h1", name: "Mio", width: 100, height: 100 }] });
  serve();
  hb = renderToStaticMarkup(createElement(HoopEditorButtons));
  check(hb.includes("New hoop") && hb.includes("Edit hoop"), "the user's hoop in the list: «New hoop» and «Edit hoop»");
  hoopEditor()!.newHoop();
  hoopEditor()!.editHoop(useStore.getState().doc.nova!.hoopRef!.id);
  check(calls.join() === "new,edit:h1", "the buttons call the module's form (edit with the hoop's id)");
  check(/<HoopEditorButtons \/>/.test(src("components", "Dock.tsx")), "in the right panel's «Hoop» section (Dock.tsx)");
  offGroup();
  offHoop();
  check(hoopEditor() === null, "removed: no editor");

  // --- i3.5 the buttons in the title bar
  const ids = ["c.cursorMode", "d.needlePath", "b.links", "b.startEnd", "c.target", "c.gridStep"];
  const orders: Record<string, number> = { "c.gridStep": 10, "c.target": 20, "b.startEnd": 30, "b.links": 40, "d.needlePath": 50, "c.cursorMode": 60 };
  const offs = ids.map((id) => registerToolbarButton({ id, module: id[0], order: orders[id], label: `X ${id}`, run: () => {} }));
  offs.push(registerToolbarButton({ id: "c.uncalibrated", module: "c", order: -1, label: "X uncal", run: () => {} }));
  check(topBarButtons().map((b) => b.id).join() === "c.gridStep,c.target,b.startEnd,b.links,d.needlePath,c.cursorMode", "the six buttons in order: grid, target, start and end, connections, needle path, cross");
  check(bottomBarButtons().map((b) => b.id).join() === "c.uncalibrated", "in the bottom bar only the zoom's note (negative order)");
  serve();
  const tb = renderToStaticMarkup(createElement(TitleBar));
  const at = ids.map((id) => tb.indexOf(`X ${id}`));
  const ordered = [...at].reverse();
  check(ordered.every((v, i) => v > 0 && (i === 0 || v > ordered[i - 1])), "in the title bar, in that order");
  check(Math.max(...at) < tb.indexOf("Optimi"), "left of Optimise and Export");
  check(!tb.includes("X uncal"), "the zoom's note is not up there");
  const bottom = src("components", "BottomBar.tsx");
  check(/const registered = bottomBarButtons\(\);/.test(bottom) && !/toolbarButtons\(\)/.test(bottom), "the bottom bar shows only those (thread colours, zoom, stitches, animation, video stay)");
  for (const o of offs) o();
  // the modules' own order numbers
  const c = src("nova", "view-aids", "install.ts");
  check(/id: "c.gridStep",\s*module: "c",\s*order: 10,/.test(c) && /id: "c.target", module: "c", order: 20,/.test(c) && /id: "c.cursorMode",\s*module: "c",\s*order: 60,/.test(c), "module c: grid 10, target 20, cross 60");
  const b = src("nova", "sequence", "canvas.ts");
  check(/"b.startEnd"[^}]*order: 30/.test(b) && /"b.links"[^}]*order: 40/.test(b), "module b: start and end 30, connections 40");
  check(/id: "d.needlePath",[\s\S]{0,120}order: 50,/.test(src("nova", "needle-path", "install.ts")), "module d: needle path 50");
  void tabsOf;

  setLanguage("it");
  done("interfaccia 0.3, registro");
})();
