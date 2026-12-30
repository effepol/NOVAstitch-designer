import { useCounting } from "./nova/core/writing";
import { copyProperties, groupSelection, pasteProperties, ungroupSelection } from "./lib/arrange";
import { zoomBy } from "./components/menuModel";
import { hideSelection, lockSelection, orderSelection, showAll, unlockAll } from "./lib/arrange";
import { DensityLegend } from "./components/DensityPanel";
import { is2D, removeNodes, selectedGradient } from "./lib/gradient";
import { TextEditorOverlay } from "./components/Lettering";
import { Box, ImagePlus, Scissors, Spline, Type, Upload, XCircle } from "lucide-react";
import { addReferencePicture } from "./components/menuModel";
import { t as coreT } from "./nova/core/i18n";
import { StitchRunning } from "./icons/stitch";
import { useEffect, useSyncExternalStore } from "react";
import { Canvas } from "./canvas/Canvas";
import { BottomBar } from "./components/BottomBar";
import { StitchOutPanel, seek, stepBlock, stepStitch } from "./components/StitchOut";
import { ContextBar, TitleBar, ToolRail } from "./components/Bars";
import { Dialogs } from "./components/Dialogs";
import { Workspace } from "./components/Panels";
import { togglePanels } from "./lib/panelActions";
import { MenuBar } from "./components/MenuBar";
import { fit, importFile, newDocument, nudge, openDocument, selectAll, cloneSelection } from "./lib/actions";
import { saveKey } from "./nova/core/saveKey";
import { CanvasStrip, ModeBarSlot, useCanvasStrips, useModeBar } from "./nova/core/ModeBar";
import { useStore } from "./store";
import { nodeToolKey } from "./lib/nodeActions";
import { referenceKey } from "./lib/references";
import { applyAccent } from "./lib/prefs";
import { StatusHints } from "./components/StatusHints";
import type { Tool } from "./types";
import { compoundSelection, joinSelection, releaseSelection } from "./lib/pathActions";
import { averageSelectedNodes } from "./lib/nodeActions";
import { t } from "./nova/i18n/filum";
import { drawingTool, isReplaced, toolForKey } from "./nova/core/registry";
import { printSheet } from "./nova/core/print";
import { welcomePageShown } from "./nova/core/mode";
import { labelTopNow, onLabelMoved, toastBottom } from "./nova/core/canvasHint";

const TOOL_KEYS: Record<string, Tool> = {
  v: "select",
  a: "node",
  c: "cut",
  h: "pan",
  m: "ruler",
  p: "pen",
  u: "curve",
  f: "freehand",
  s: "satin",
  r: "rect",
  e: "ellipse",
  t: "text",
  g: "gradient",
  b: "builder",
  d: "guides",
};

function useShortcuts() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest("input,textarea,select,[contenteditable]")) return;
      const s = useStore.getState();
      // a dialog is open (the store's, or a panel's own, e.g. font info):
      // keys don't edit the design behind it. Saving still works, and undo in
      // the dialogs that edit the design themselves (threads, palette).
      if (s.dialog || document.querySelector(".backdrop")) {
        const k = e.key.toLowerCase();
        if (!(e.ctrlKey || e.metaKey)) return;
        if (k === "s") {
          e.preventDefault();
          void saveKey(e.shiftKey);
        } else if ((k === "z" || k === "y") && (s.dialog === "threads" || s.dialog === "palette")) {
          e.preventDefault();
          if (k === "y" || e.shiftKey) s.redo();
          else s.undo();
        }
        return;
      }
      // a picture being adjusted, then the node tool's point selection
      if (referenceKey(e) || nodeToolKey(e)) {
        e.preventDefault();
        return;
      }
      const mod = e.ctrlKey || e.metaKey;
      const k = e.key.toLowerCase();
      if (mod && k === "g") {
        e.preventDefault();
        if (e.shiftKey) ungroupSelection();
        else groupSelection();
        return;
      }
      // path commands: join, average points, compound paths
      if (mod && (k === "j" || e.code === "KeyJ")) {
        e.preventDefault();
        if (e.altKey) averageSelectedNodes();
        else joinSelection();
        return;
      }
      if (mod && (k === "8" || e.code === "Digit8")) {
        e.preventDefault();
        if (e.altKey && e.shiftKey) releaseSelection();
        else compoundSelection();
        return;
      }
      if (mod && e.shiftKey && (k === "c" || k === "v")) {
        e.preventDefault();
        if (k === "c") copyProperties();
        else pasteProperties(false);
        return;
      }
      if (mod) {
        const map: Record<string, () => void> = {
          ",": () => s.openSettings(),
          "\\": togglePanels,
          "]": () => orderSelection(e.shiftKey ? "front" : "forward"),
          "}": () => orderSelection("front"),
          "[": () => orderSelection(e.shiftKey ? "back" : "backward"),
          "{": () => orderSelection("back"),
          "3": () => (e.altKey ? showAll() : hideSelection()),
          "2": () => (e.altKey ? unlockAll() : lockSelection()),
          k: () => s.setDialog("palette"),
          z: () => (e.shiftKey ? s.redo() : s.undo()),
          y: s.redo,
          d: s.duplicateSelection,
          a: selectAll,
          s: () => saveKey(e.shiftKey),
          o: openDocument,
          i: importFile,
          e: () => s.setDialog("export"),
          // NOVAstitch: Ctrl+P as File › Print PDF (module l's sheet when registered)
          p: () => (e.shiftKey ? s.setDialog("palette") : printSheet(() => s.setDialog("production"))),
          n: newDocument,
        };
        if (map[k]) {
          e.preventDefault();
          map[k]();
        }
        return;
      }
      // NOVAstitch: a registered drawing tool gets Esc, Backspace and Delete from the canvas (nova/core/registry)
      if (drawingTool(s.tool) && (k === "escape" || k === "backspace" || k === "delete")) return;
      if (k === "delete" || k === "backspace") {
        if (s.tool === "gradient" && s.gradNodes.length) {
          const sg = selectedGradient();
          if (sg && is2D(sg.params.kind)) {
            if (!removeNodes(sg.group, s.gradNodes)) s.toast(sg.params.kind === "mesh" ? t("filum.barre.the_mesh_border_stays_select") : t("filum.barre.a_gradient_keeps_at_least"));
            return;
          }
        }
        if (s.tool !== "pen" && s.tool !== "satin" && s.tool !== "curve") s.deleteSelection();
        return;
      }
      if (k === "escape") {
        // drawing with the pen, curvature or satin tool: Esc finishes the path (the canvas does that)
        if (s.drafting) return;
        if (s.tool === "gradient" && s.gradNodes.length) s.set({ gradNodes: [] });
        else if (s.anim.index != null) s.set({ anim: { ...s.anim, playing: false, index: null } });
        else if (s.tool !== "select") s.setTool("select");
        else s.select([]);
        return;
      }
      // the stitch-out player takes the arrows while it is open
      if (s.anim.index != null && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const dir = k === "arrowleft" ? -1 : k === "arrowright" ? 1 : 0;
        if (dir) return (e.preventDefault(), e.shiftKey ? stepBlock(dir) : stepStitch(dir));
        if (k === "home") return (e.preventDefault(), seek(0));
        if (k === "end") return (e.preventDefault(), seek(Infinity));
      }
      const step = e.shiftKey ? s.prefs.nudgeBig : s.prefs.nudge;
      if (k === "arrowleft") return (e.preventDefault(), nudge(-step, 0));
      if (k === "arrowright") return (e.preventDefault(), nudge(step, 0));
      if (k === "arrowup") return (e.preventDefault(), nudge(0, -step));
      if (k === "arrowdown") return (e.preventDefault(), nudge(0, step));
      if (k === "1") return s.setViewMode("vector");
      if (k === "2") return s.setViewMode("stitch");
      if (k === "3") return s.setViewMode("realistic");
      if (k === "4") return s.set({ finished: !s.finished });
      // NOVAstitch (04/12): the physical key, so Shift+0 fits the design on every layout (Italian: Shift+0 gives «=»)
      if (k === "0" || k === ")" || e.code === "Digit0" || e.code === "Numpad0") return fit(e.shiftKey ? "design" : "hoop");
      if (k === "?") return s.setDialog("shortcuts");
      if ((k === "d" || e.code === "KeyD") && e.altKey) return (e.preventDefault(), cloneSelection());
      if (k === "d" && e.shiftKey) return s.set({ showDensity: !s.showDensity });
      if (k === "+" || k === "=") return zoomBy(1.25);
      if (k === "-") return zoomBy(0.8);
      // NOVAstitch (05/12): the key of a Filum tool a module's tool replaced is that tool's (below)
      if (TOOL_KEYS[k] && !e.altKey && !isReplaced(TOOL_KEYS[k])) {
        if (k === "t") s.setTool("text");
        else s.setTool(TOOL_KEYS[k]);
      } else if (!e.altKey && toolForKey(k)) {
        // NOVAstitch (03/12): a module's drawing tool with its own key (nova/core/registry)
        s.setTool(toolForKey(k)!.id as Tool);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}

function ViewModes() {
  const mode = useStore((s) => s.viewMode);
  const set = useStore((s) => s.setViewMode);
  const finished = useStore((s) => s.finished);
  return (
    <div className="viewmodes" role="group" aria-label={t("filum.barre.view_mode")}>
      <button className={`icon-btn ${mode === "vector" ? "on" : ""}`} title={t("filum.barre.vector_view_1")} onClick={() => set("vector")}>
        <Spline size={15} />
      </button>
      <button className={`icon-btn ${mode === "stitch" ? "on" : ""}`} title={t("filum.barre.stitch_view_2")} onClick={() => set("stitch")}>
        <StitchRunning size={15} />
      </button>
      <button className={`icon-btn ${mode === "realistic" ? "on" : ""}`} title={t("filum.barre.realistic_view_3")} onClick={() => set("realistic")}>
        <Box size={15} />
      </button>
      <span className="vsep" />
      <button
        className={`icon-btn ${finished ? "on" : ""}`}
        title={t("filum.barre.finished_piece_4_the_jump")}
        aria-pressed={finished}
        disabled={mode === "vector"}
        onClick={() => useStore.getState().set({ finished: !finished })}
      >
        <Scissors size={15} />
      </button>
    </div>
  );
}

function EmptyHint() {
  const n = useStore((s) => s.doc.objects.length);
  // NOVAstitch: the welcome page only in Assisted mode; in Studio the empty canvas stays empty (the human decision-maker, 01/12)
  if (!welcomePageShown(n)) return null;
  return (
    <div className="empty-hint">
      <div style={{ fontSize: "var(--fs-xl)", fontWeight: "var(--fw-semibold)", color: "var(--text)" }}>{t("filum.barre.start_a_design")}</div>
      <div>{t("filum.barre.draw_with_the_tools_on")}</div>
      <div className="cards">
        {/* NOVAstitch (module 0, contract rev 2153/2208): no auto-digitizer: a reference picture to trace over */}
        <button className="card" data-nova="core" onClick={() => void addReferencePicture()}>
          <ImagePlus size={18} />
          <b>{coreT("core.raster.card")}</b>{coreT("core.raster.cardHint")}
        </button>
        <button className="card" onClick={importFile}>
          <Upload size={18} />
          <b>{t("filum.barre.import")}</b>{t("filum.barre.ink_stitch_svg_pes_dst")}
        </button>
        <button className="card" onClick={() => useStore.getState().setTool("text")}>
          <Type size={18} />
          <b>{t("filum.barre.lettering")}</b>{t("filum.barre.click_to_type_stitched_embroidery")}
        </button>
        {/* NOVAstitch (module 0, contract rev 2051): no «Sample» card (the Mountain badge demo is gone) */}
      </div>
    </div>
  );
}

function PlanningIndicator() {
  const planning = useCounting(); // NOVAstitch (module q, data, Architect, B69): a lettering being edited counts
  const err = useStore((s) => s.planError);
  if (err) return <div className="planning" style={{ color: "var(--accent)" }}>{t("filum.barre.engine_err", { err })}</div>;
  if (!planning) return null;
  return (
    <div className="planning">
      <span className="dot-pulse" />{t("filum.barre.generating_stitches")}
    </div>
  );
}

function Toasts() {
  const toasts = useStore((s) => s.toasts);
  // NOVAstitch (module 0, Architect): above the tool's label at the bottom of the canvas, 8 px away; where it
  // was when there is none (nova/core/canvasHint.ts)
  const labelTop = useSyncExternalStore(onLabelMoved, labelTopNow, () => null);
  return (
    <div className="toasts" aria-live="polite" style={labelTop === null ? undefined : { bottom: toastBottom(window.innerHeight, labelTop) }}>
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.kind ?? ""}`}>
          {/* NOVAstitch (r.4): an error is not told by its colour alone */}
          {t.kind === "error" && <XCircle size={15} aria-hidden="true" />}
          {t.text}
        </div>
      ))}
    </div>
  );
}

export default function App() {
  const theme = useStore((s) => s.theme);
  useShortcuts();
  const accent = useStore((s) => s.prefs.accent);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    applyAccent(accent, theme);
  }, [theme, accent]);
  // NOVAstitch (Font Creator 3B): a module's mode bar and canvas strips change the grids; without them, Filum's
  const modeBar = useModeBar();
  const strips = useCanvasStrips();
  return (
    <div className={modeBar ? "app nova-with-mode-bar" : "app"}>
      <MenuBar />
      <TitleBar />
      {/* NOVAstitch: a module's mode bar (Font Creator 3B), nothing without one */}
      <ModeBarSlot />
      <ContextBar />
      <Workspace
        rail={<ToolRail />}
        center={
          <div className={strips ? "center nova-with-strips" : "center"} style={strips ? { gridTemplateRows: strips } : undefined}>
            <CanvasStrip side="top" />
            <div style={{ position: "relative", minHeight: 0, display: "grid" }}>
              <Canvas />
              <TextEditorOverlay />
              <ViewModes />
              <DensityLegend />
              <PlanningIndicator />
              <EmptyHint />
            </div>
            <CanvasStrip side="bottom" />
            <StitchOutPanel />
            <BottomBar />
          </div>
        }
      />
      <StatusHints />
      <Dialogs />
      <Toasts />
    </div>
  );
}
