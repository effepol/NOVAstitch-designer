// Module q, Filati Creator: the colours of a chart in a list that stays quick
// with a thousand: only the rows in view are drawn. A row is dragged by its
// grip; the arrows go along the rows, with Alt they carry the colour.

import { GripVertical } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { t } from "../core/i18n";
import type { Colour } from "./model";

const ROW = 28;
const SHOWN = 10;
/** Rows drawn above and below those in view. */
const MORE = 6;

interface Props {
  list: Colour[];
  /** The places in `list` of the rows to show, in order. */
  rows: number[];
  at: number;
  onAt: (i: number) => void;
  /** null: the rows cannot be moved now (a search is on). */
  onMove: ((from: number, to: number) => void) | null;
}

export function ColourList({ list, rows, at, onAt, onMove }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [top, setTop] = useState(0);
  const [drag, setDrag] = useState<{ from: number; to: number } | null>(null);
  const place = rows.indexOf(at);
  // the chosen one in view, wherever it is chosen from
  useEffect(() => {
    const b = box.current;
    if (!b || place < 0) return;
    if (place * ROW < b.scrollTop) b.scrollTop = place * ROW;
    else if ((place + 1) * ROW > b.scrollTop + b.clientHeight) b.scrollTop = (place + 1) * ROW - b.clientHeight;
  }, [place, rows.length]);

  const rowAt = (e: PointerEvent) => {
    const b = box.current!;
    const r = b.getBoundingClientRect();
    // near an end the list goes on by itself
    if (e.clientY < r.top + ROW / 2) b.scrollTop -= ROW / 2;
    else if (e.clientY > r.bottom - ROW / 2) b.scrollTop += ROW / 2;
    return Math.max(0, Math.min(rows.length - 1, Math.floor((e.clientY - r.top + b.scrollTop) / ROW)));
  };
  const keys = (e: KeyboardEvent) => {
    const step = { ArrowUp: -1, ArrowDown: 1, PageUp: -SHOWN, PageDown: SHOWN, Home: -rows.length, End: rows.length }[e.key];
    if (step === undefined || !rows.length) return;
    e.preventDefault();
    const to = Math.max(0, Math.min(rows.length - 1, (place < 0 ? 0 : place) + step));
    if (e.altKey) {
      if (onMove && place >= 0 && to !== place) onMove(rows[place], rows[to]);
    } else onAt(rows[to]);
  };

  const first = Math.max(0, Math.floor(top / ROW) - MORE);
  const seen = rows.slice(first, first + SHOWN + 2 * MORE);
  return (
    <div
      ref={box}
      role="listbox"
      aria-label={t("q.t.colours")}
      aria-activedescendant={place >= 0 ? `q-t-${at}` : undefined}
      tabIndex={0}
      data-q-colours={rows.length}
      onScroll={(e) => setTop(e.currentTarget.scrollTop)}
      onKeyDown={keys}
      style={{ height: Math.min(SHOWN, Math.max(2, rows.length)) * ROW + 2, overflowY: "auto", border: "1px solid var(--border)", borderRadius: "var(--r-md)", background: "var(--field, var(--bg))", position: "relative" }}
    >
      <div style={{ height: rows.length * ROW, position: "relative" }}>
        {seen.map((i, n) => {
          const c = list[i];
          const row = first + n;
          return (
            <div
              key={i}
              id={`q-t-${i}`}
              role="option"
              aria-selected={i === at}
              data-q-colour={i}
              onClick={() => onAt(i)}
              style={{
                position: "absolute", top: row * ROW, left: 0, right: 0, height: ROW, display: "flex", alignItems: "center", gap: 6, padding: "0 6px", boxSizing: "border-box", cursor: "default",
                background: i === at ? "color-mix(in srgb, var(--accent) 16%, transparent)" : undefined,
                opacity: drag && rows[drag.from] === i ? 0.45 : 1,
              }}
            >
              <span
                data-q-grip
                title={onMove ? t("q.t.drag") : undefined}
                style={{ display: "flex", color: "var(--muted)", cursor: onMove ? "grab" : "default", opacity: onMove ? 1 : 0.3, touchAction: "none" }}
                onPointerDown={(e) => {
                  if (!onMove || e.button) return;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setDrag({ from: row, to: row });
                }}
                onPointerMove={(e) => drag && setDrag({ from: drag.from, to: rowAt(e) })}
                onPointerUp={() => {
                  if (drag && drag.to !== drag.from) onMove?.(rows[drag.from], rows[drag.to]);
                  else onAt(i);
                  setDrag(null);
                }}
                onPointerCancel={() => setDrag(null)}
                // the click that ends a drag is not a choice of the row it began on
                onClick={(e) => e.stopPropagation()}
              >
                <GripVertical size={13} />
              </span>
              <span style={{ width: 18, height: 18, flex: "none", borderRadius: 4, background: c.color, border: "1px solid var(--border)" }} />
              <span style={{ width: 58, flex: "none", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontFamily: "var(--font-mono, monospace)" }} data-dato title={c.code}>
                {c.code || "–"}
              </span>
              <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: c.name ? undefined : "var(--muted)" }} data-dato title={c.name}>
                {c.name || t("q.t.noName")}
              </span>
            </div>
          );
        })}
        {/* where the dragged one will go */}
        {drag && drag.to !== drag.from && <div style={{ position: "absolute", left: 0, right: 0, height: 2, background: "var(--accent)", top: (drag.to > drag.from ? drag.to + 1 : drag.to) * ROW - 1, pointerEvents: "none" }} />}
      </div>
    </div>
  );
}
