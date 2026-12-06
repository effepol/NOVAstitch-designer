// Module k (Font Creator), k-12: the bench of step 3 «Lettere» (interface 3B,
// approved 04/12), in module 0's canvas strips, fixed above and below the canvas.
// - above, the cassa: one group at a time (its tab says how many are done); a letter
//   green when done, yellow while in progress, white still to do; an orange border on
//   a letter with a warning, a red one on the open letter; a small mark on the seven
//   master letters until they are done. A click opens the letter.
// - below, the test line: a text of one's own («AVATAR HOHO noon» to start with),
//   drawn from the font's shapes and redrawn as one digitizes; letters not done grey.
//   The real stitches are in step 4.

import { useMemo, type CSSProperties } from "react";
import "./texts";
import { t, useLanguage } from "../core/i18n";
import { GROUPS, MASTER_LETTERS, groupLabel, type GroupId } from "./charset";
import { cellFrame } from "./cell";
import { marginsOf, pathD, placedGlyph, PX } from "./glyphs";
import { guideValue } from "./guides";
import { glyphOf, type FontProject, type GlyphStatus } from "./model";
import { fontIssues } from "./checks";
import { shapesOf } from "./spacing";
import { openCell, setCassa, setProva, useSession } from "./session";

/** The cassa's groups: the master letters first, then those of charset.ts. */
export const CASSA_GROUPS: { id: string; chars: readonly string[] }[] = [{ id: "masters", chars: MASTER_LETTERS }, ...GROUPS];

const FILL: Record<GlyphStatus, string> = {
  done: "color-mix(in srgb, var(--success) 30%, var(--paper))",
  doing: "color-mix(in srgb, var(--warning) 30%, var(--paper))",
  todo: "var(--paper)",
};

/** A click on a letter of the cassa: it opens in the canvas. */
export const pickLetter = (ch: string): void => openCell(ch);

const ROW: CSSProperties = { display: "flex", gap: 4, alignItems: "center", overflowX: "auto", padding: "2px 8px" };
const TAB: CSSProperties = { background: "transparent", color: "var(--text)", border: "1px solid var(--border)", borderRadius: 10, padding: "0 8px", font: "inherit", fontSize: "var(--fs-xs)", cursor: "pointer", whiteSpace: "nowrap" };

function Letter({ f, ch, open, warn }: { f: FontProject; ch: string; open: boolean; warn: string | null }) {
  const g = glyphOf(f, ch);
  const c = cellFrame(f);
  const master = (MASTER_LETTERS as readonly string[]).includes(ch) && g.status !== "done";
  const what = [ch, t(`k.status.${g.status}`), master ? t("k.cassa.master") : "", open ? t("k.cassa.open") : "", warn ?? ""].filter(Boolean).join(" · ");
  return (
    <button
      title={what}
      aria-label={what}
      aria-pressed={open}
      data-ch={ch}
      data-status={g.status}
      data-open={open ? "1" : undefined}
      data-warn={warn ? "1" : undefined}
      onClick={() => pickLetter(ch)}
      style={{
        position: "relative",
        flex: "none",
        width: 40,
        height: 50,
        padding: 0,
        borderRadius: 4,
        cursor: "pointer",
        background: FILL[g.status],
        color: "var(--paper-text)",
        border: open ? "2px solid var(--accent)" : warn ? "2px solid var(--warning)" : "1px solid var(--border-strong, var(--border))",
      }}
    >
      <svg viewBox={`0 0 ${c.w} ${c.h}`} width="34" height="44" aria-hidden="true">
        <g transform={`translate(${c.ox} ${c.oy})`}>
          {g.reference.map((d, i) => (
            <path key={`r${i}`} d={d} fill="none" stroke="var(--muted)" strokeWidth={0.4} strokeDasharray="1 0.6" />
          ))}
          {g.objects.map((o) => (
            <path key={o.id} d={pathD(o.paths)} fill={o.stitch.type === "fill" ? "currentColor" : "none"} stroke="currentColor" strokeWidth={0.5} />
          ))}
        </g>
      </svg>
      <span style={{ position: "absolute", top: 0, right: 3, fontSize: "var(--fs-xs)", fontWeight: "var(--fw-bold)" as CSSProperties["fontWeight"], color: "var(--muted)" }}>{ch}</span>
      {master && (
        <span data-master="1" aria-hidden="true" style={{ position: "absolute", top: 0, left: 3, fontSize: "var(--fs-xs)", color: "var(--accent)" }}>
          ★
        </span>
      )}
    </button>
  );
}

/** The top strip: the cassa. */
export function Cassa() {
  useLanguage();
  const s = useSession();
  const f = s.font;
  const issues = useMemo(() => fontIssues(f), [f]);
  const warnOf = (ch: string) => issues.find((i) => i.ch === ch)?.text ?? null;
  const group = CASSA_GROUPS.find((g) => g.id === s.cassa) ?? CASSA_GROUPS[0];
  const done = (chars: readonly string[]) => chars.filter((c) => glyphOf(f, c).status === "done").length;
  return (
    <div data-nova="k" data-nova-anchor="k.cassa" role="region" aria-label={t("k.cassa.label")} style={{ height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", gap: 2, background: "var(--panel)", borderBottom: "1px solid var(--border)", boxSizing: "border-box" }}>
      <div role="tablist" aria-label={t("k.cassa.label")} style={ROW}>
        {CASSA_GROUPS.map((g) => (
          <button key={g.id} role="tab" aria-selected={g.id === group.id} data-group={g.id} onClick={() => setCassa(g.id)} style={g.id === group.id ? { ...TAB, background: "var(--accent)", color: "var(--accent-fg)", borderColor: "var(--accent)" } : TAB}>
            {`${g.id === "masters" ? t("k.grid.masters") : groupLabel(g.id as GroupId)} ${done(g.chars)}/${g.chars.length}`}
          </button>
        ))}
      </div>
      <div style={ROW} data-cassa={group.id}>
        {group.chars.map((ch) => (
          <Letter key={ch} f={f} ch={ch} open={s.editing === ch} warn={warnOf(ch)} />
        ))}
      </div>
    </div>
  );
}

/** One letter of the test line. */
export interface ProvaLetter {
  ch: string;
  done: boolean;
  /** Where it starts, mm. */
  x: number;
  /** What to draw (mm, baseline at 0, from x): its objects; not digitized, its outline to trace or a box. */
  shapes: { d: string; fill: boolean }[];
  /** Not digitized yet: drawn dashed. */
  empty: boolean;
}

/** The test line set with the font, as the lettering sets it (advances, kerning), letter by letter. */
export function provaLine(f: FontProject, text: string): ProvaLetter[] {
  const kern = (f.info.kerning_pairs ?? {}) as Record<string, number>;
  const space = (Number(f.info.horiz_adv_x_space) || 20) * PX;
  const cap = guideValue(f.guides, "capHeight");
  const out: ProvaLetter[] = [];
  let x = 0;
  let last: string | null = null;
  for (const ch of Array.from(text.split("\n")[0] ?? "")) {
    if (!ch.trim()) {
      x += space;
      last = null;
      continue;
    }
    const g = glyphOf(f, ch);
    const placed = placedGlyph(f, ch);
    if (placed) {
      x -= last !== null ? (kern[`${last} ${ch}`] ?? kern[last + ch] ?? 0) * PX : 0;
      out.push({ ch, done: g.status === "done", x, shapes: shapesOf(placed.objects), empty: false });
      x += placed.advance;
      last = ch;
      continue;
    }
    // not digitized yet: its outline to trace, else the room of a letter
    const m = marginsOf(f, ch);
    const w = cap * 0.6;
    const shapes = g.reference.length ? g.reference.map((d) => ({ d, fill: false })) : [{ d: `M0 0L${w} 0L${w} ${-cap}L0 ${-cap}Z`, fill: false }];
    out.push({ ch, done: false, x: x + m.left, shapes, empty: true });
    x += m.left + w + m.right;
    last = null;
  }
  return out;
}

/** The bottom strip: the test line. */
export function RigaProva() {
  useLanguage();
  const s = useSession();
  const f = s.font;
  const line = useMemo(() => provaLine(f, s.prova), [f, s.prova]);
  const cap = guideValue(f.guides, "capHeight");
  const asc = Math.max(cap, guideValue(f.guides, "ascender") || cap);
  const desc = Math.abs(guideValue(f.guides, "descender") || cap * 0.3);
  const end = line.reduce((w, l) => Math.max(w, l.x + cap), cap);
  const pad = 1;
  return (
    <div data-nova="k" data-nova-anchor="k.prova" role="region" aria-label={t("k.prova.label")} style={{ height: "100%", display: "flex", alignItems: "center", gap: 8, padding: "4px 8px", background: "var(--panel)", borderTop: "1px solid var(--border)", boxSizing: "border-box" }}>
      <label style={{ display: "flex", flexDirection: "column", gap: 2, fontSize: "var(--fs-xs)", color: "var(--muted)", flex: "none" }}>
        {t("k.prova.label")}
        <input className="input" style={{ width: 200 }} value={s.prova} onChange={(e) => setProva(e.target.value)} aria-label={t("k.prova.label")} data-nova-anchor="k.prova.text" />
      </label>
      <svg data-prova="1" viewBox={`${-pad} ${-asc - pad} ${end + 2 * pad} ${asc + desc + 2 * pad}`} preserveAspectRatio="xMinYMid meet" style={{ flex: 1, height: "100%", minWidth: 0, background: "var(--paper)", borderRadius: 4 }} role="img" aria-label={s.prova}>
        {line.map((l, i) => (
          <g key={i} transform={`translate(${l.x} 0)`} data-ch={l.ch} data-done={l.done ? "1" : "0"} color={l.done ? "var(--paper-text)" : "var(--muted)"} opacity={l.done ? 1 : 0.6}>
            {l.shapes.map((x, j) => (
              <path key={j} d={x.d} fill={x.fill && !l.empty ? "currentColor" : "none"} stroke="currentColor" strokeWidth={x.fill && !l.empty ? 0 : 0.3} strokeDasharray={l.empty ? "1 0.6" : undefined} />
            ))}
          </g>
        ))}
      </svg>
    </div>
  );
}
