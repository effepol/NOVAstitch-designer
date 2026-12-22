// Module q, Varietà Creator: the rows of a variety, each with its needle
// points where the engine puts them. A row is dragged sideways (or moved with
// the arrow keys) to shift it; the pale rows are the repeat of the sequence.
// Drawn under the pointer while it is dragged, one change at the release.

import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { t } from "../core/i18n";
import { NEEDLE_RED } from "../varieties/thumbs";
import { periodOf, rowPoints, wrap, type RowEdit } from "./model";
import { FINE, SNAP } from "./params";

/** The drawing, in its own units: the rows' height, how many at least, the width in mm. */
const ROW = 15;
const LEAST = 8;
const pct = (s: number) => String(Math.round(s * 1000) / 10).replace(".", t("q.decimal"));

/** The width shown (mm): two sequences at least, and enough to see the pattern. */
export const shownWidth = (period: number): number => Math.max(2 * period, 12);

export const snapped = (s: number, fine: boolean): number => wrap(Math.round(s / (fine ? FINE : SNAP)) * (fine ? FINE : SNAP));

export function Grid({ lengths, rows, at, onAt, onRows, onEdit }: { lengths: number[]; rows: number[]; at: number; onAt: (i: number) => void; onRows: (rows: number[]) => void; onEdit: (e: RowEdit) => void }) {
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<{ row: number; x: number; from: number } | null>(null);
  const [live, setLive] = useState<{ row: number; shift: number } | null>(null);
  const period = periodOf(lengths);
  const width = shownWidth(period);
  const shown = Math.max(rows.length * 2, LEAST);
  const W = 300;
  const px = W / width;
  const shift = (i: number) => (live?.row === i ? live.shift : rows[i]);

  /** The pointer's x in mm. */
  const mm = (e: PointerEvent) => {
    const b = svg.current!.getBoundingClientRect();
    return ((e.clientX - b.left) / b.width) * width;
  };
  const down = (e: PointerEvent<SVGGElement>, row: number) => {
    if (e.button !== 0) return;
    onAt(row);
    drag.current = { row, x: mm(e), from: rows[row] };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const by = (mm(e) - d.x) / period;
    if (!live && Math.abs(mm(e) - d.x) * px < 2) return; // a click, not a drag
    setLive({ row: d.row, shift: snapped(d.from + by, e.shiftKey) });
  };
  const up = () => {
    const l = live;
    drag.current = null;
    setLive(null);
    if (l && l.shift !== rows[l.row]) onRows(rows.map((s, i) => (i === l.row ? l.shift : s)));
  };
  const stop = () => {
    drag.current = null;
    setLive(null);
  };
  const key = (e: KeyboardEvent) => {
    const by = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
    if (by) onRows(rows.map((s, i) => (i === at ? wrap(s + by * (e.shiftKey ? FINE : SNAP)) : s)));
    else if (e.key === "ArrowUp" && e.altKey) onEdit("up");
    else if (e.key === "ArrowDown" && e.altKey) onEdit("down");
    else if (e.key === "ArrowUp") onAt(Math.max(0, at - 1));
    else if (e.key === "ArrowDown") onAt(Math.min(rows.length - 1, at + 1));
    else if (e.key === "Delete") onEdit("delete");
    else if (e.key === "Escape" && drag.current) stop();
    else return;
    e.preventDefault();
    e.stopPropagation(); // not the design's keys
  };

  return (
    <svg
      ref={svg}
      viewBox={`0 0 ${W} ${shown * ROW}`}
      width="100%"
      style={{ display: "block", border: "1px solid var(--border)", borderRadius: 4, touchAction: "none", userSelect: "none" }}
      tabIndex={0}
      role="listbox"
      aria-label={t("q.v.rows")}
      aria-activedescendant={`q-row-${at}`}
      onKeyDown={key}
      data-q-grid
    >
      {Array.from({ length: shown }, (_, i) => {
        const row = i % rows.length;
        const own = i < rows.length;
        const y = (i + 0.5) * ROW;
        const s = shift(row);
        const pts = rowPoints(lengths, wrap(s), width);
        const dots = pts.map((x) => <circle key={x} cx={x * px} cy={y} r={2.8} fill={NEEDLE_RED} />);
        return own ? (
          <g
            key={i}
            id={`q-row-${i}`}
            role="option"
            aria-selected={at === i}
            aria-label={t("q.v.row", { n: i + 1, pct: pct(s) })}
            data-q-row={i}
            style={{ cursor: "ew-resize" }}
            onPointerDown={(e) => down(e, i)}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={stop}
          >
            <rect x={0} y={i * ROW} width={W} height={ROW} fill={at === i ? "var(--accent)" : "transparent"} opacity={at === i ? 0.18 : 1} />
            <line x1={0} x2={W} y1={y} y2={y} stroke="var(--text)" strokeWidth={0.8} />
            {dots}
          </g>
        ) : (
          <g key={i} opacity={0.35} aria-hidden="true" pointerEvents="none">
            <line x1={0} x2={W} y1={y} y2={y} stroke="var(--text)" strokeWidth={0.8} />
            {dots}
          </g>
        );
      })}
    </svg>
  );
}
