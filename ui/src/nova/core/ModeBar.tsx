// NOVAstitch (the human decision-maker, 04/12, Font Creator 3B): where the mode bar and the canvas strips go
// (registry.ts: showModeBar, showCanvasStrip). Without them nothing is added: the window is Filum's.

import { activeModeBar, canvasStrip, useRegistry } from "./registry";

/** The mode bar, between the title bar and the context bar (App.tsx). */
export function ModeBarSlot() {
  useRegistry();
  const bar = activeModeBar();
  if (!bar) return null;
  return (
    <div className="nova-mode-bar" data-nova={bar.module}>
      {bar.render()}
    </div>
  );
}

/** True while a module shows a mode bar (App.tsx adds a row to the window's grid). */
export function useModeBar(): boolean {
  useRegistry();
  return activeModeBar() !== null;
}

/** The strips' rows of the center (App.tsx): null without strips; else the grid rows with the canvas between them. */
export function useCanvasStrips(): string | null {
  useRegistry();
  const top = canvasStrip("top");
  const bottom = canvasStrip("bottom");
  if (!top && !bottom) return null;
  return `${top?.height ?? 0}px minmax(0, 1fr) ${bottom?.height ?? 0}px auto 36px`;
}

/**
 * A fixed strip, above (row 1) or below (row 3) the canvas: outside the canvas's box, so it stays still
 * when zooming or scrolling and takes its height out of the canvas. While any strip is shown both rows are
 * there (the missing one 0 px high), so the canvas keeps row 2; without strips nothing is rendered.
 */
export function CanvasStrip({ side }: { side: "top" | "bottom" }) {
  useRegistry();
  const top = canvasStrip("top");
  const bottom = canvasStrip("bottom");
  if (!top && !bottom) return null;
  const strip = side === "top" ? top : bottom;
  return (
    <div className={`nova-canvas-strip nova-canvas-strip-${side}`} data-nova={strip?.module ?? "core"} style={{ height: strip?.height ?? 0 }}>
      {strip?.render()}
    </div>
  );
}
