// Module b: the «Sequence» panel, a tab registered beside Filum's Layers and Issues.
// One row per object in sewing order (a lettering is one row); per row the
// lock stitches at the start and end, trim after, stop after and the stitch
// count from the plan. Every change goes through a command (one undo step);
// dragging a row reorders on the drop, with b.reorder.

import { useDrafts } from "../core/writing";
import { memo, useEffect, useMemo, useRef, useState, type CSSProperties, type DragEvent } from "react";
import { ChevronDown, ChevronRight, ChevronUp, Eye, EyeOff, GripVertical, ImagePlus, Lock, MapPin, MapPinOff, Split, Trash2, TriangleAlert, Type, Unlock } from "lucide-react";
import { addReference, moveReference, removeReference, updateReference } from "../../lib/references";
import { openFile } from "../../lib/platform";
import { setGroupsFolded, Thumb } from "../../components/Dock";
import type { GroupLayerRow } from "../../lib/layerRows";
import { Jump, LockStitch, MachineStop, NoOptimize, StitchRunning, Trim } from "../../icons/stitch";
import { Menu } from "../../components/MenuBar";
import type { MenuItem } from "../../components/menuModel";
import { planOf, useStore } from "../../store";
import type { DesignObject, ReferenceImage, StitchDocument } from "../../types";
import { runCommand, runFromPanel } from "../core/commands";
import { currentMode } from "../core/mode";
import { t, useLanguage } from "../core/i18n";
import { LINK_CHOICES, linkChoice, withTie, tiesOf, type LinkChoice } from "./commands";
import { focusRow } from "./events";
import { stillOf } from "./branch";
import { setEnds } from "./groupEnds"; // module m, B123.2
import { canSplit, splitLettering } from "./letters";
import { clickSelection, dropOnto, indexOf, panelRows, rowOf, rowStitches, stitchesPerObject, uncoveredJoins, type SequenceRow } from "./rows";
import { LINK_COLOR, TIE_COLOR, linkKinds, type LinkKind } from "./overlay";
import "./texts";
// NOVAstitch (module 0, PR 4 g): after Ottimizza one row for each original object
import { joinOptimized, optimizedIds, type OptimizedRow } from "../core/optimizedRows";
import { tellOrderLocked } from "../core/orderLocked";
import { allKept, nextOptimize, optimizeState, OPTIMIZE_STATES, type ShownState } from "../core/noOptimize"; // module m, B96
import { CommandError } from "../core/commands";
import { objectName } from "../../lib/objectName"; // NOVAstitch (module m, B11): an object with no name shows its type and number (lib/objectName.ts)

// two lines: grip, eye, lock, place, preview, name; under the name, at the right: stitches,
// start/end, lock stitches, connection, stop (the panel is narrow: the name keeps its room)
const COLUMNS: CSSProperties = { gridTemplateColumns: "12px 18px 18px 20px 26px minmax(0, 1fr)", height: "auto", minHeight: 33, rowGap: 0, paddingTop: 2, paddingBottom: 2 };
const SECOND_LINE: CSSProperties = { gridColumn: "4 / -1", display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 2 };
// grip, fold, name, lock, eye
const GROUP_COLUMNS: CSSProperties = { gridTemplateColumns: "12px 22px minmax(0, 1fr) 18px 18px" };
const on: CSSProperties = { color: "var(--accent)" };

type Drop = { key: string; over: string | null; at: "above" | "below" };

export function SequencePanel() {
  const lang = useLanguage();
  // while the design is dragged on the canvas, the document before the drag (stillOf)
  const doc = useStore(stillOf);
  const selection = useStore((s) => s.selection);
  const folded = useStore((s) => s.foldedGroups);
  useStore((s) => s.plan);
  // the plan of this very document, else the last counts known (by object id) while it is planned
  const last = useRef<Map<string, number> | null>(null);
  const plan = planOf.get(doc);
  const counts = useMemo(() => (plan ? (last.current = stitchesPerObject(doc, plan)) : last.current), [doc, plan]);
  const assisted = currentMode() === "assisted";
  // Studio: a sewn connection chosen by hand that stays uncovered warns on its object; what the
  // plan does after each row, for the colour of its connection icon. While the new plan is
  // computed, the last ones known stay (the icons do not flicker on every row at every change).
  const lastWarnings = useRef<Set<string> | undefined>(undefined);
  const lastKinds = useRef<Map<string, LinkKind> | undefined>(undefined);
  const warnings = useMemo(() => (plan ? (lastWarnings.current = uncoveredJoins(doc, plan, assisted)) : lastWarnings.current), [doc, plan, assisted]);
  const kinds = useMemo(() => (plan ? (lastKinds.current = linkKinds(doc, plan)) : lastKinds.current), [doc, plan]);
  return <SequenceView doc={doc} selection={selection} counts={counts} assisted={assisted} warnings={warnings} kinds={kinds} folded={folded} lang={lang} />;
}

const KIND_ICON = { trim: Trim, jump: Jump, join: StitchRunning };
/** A lock stitch icon: green on, red off (the human decision-maker, 25/11). */
const tieStyle = (lit: boolean, flip = false): CSSProperties => ({ color: lit ? TIE_COLOR.on : TIE_COLOR.off, ...(flip ? { transform: "scaleX(-1)" } : {}) });
/**
 * The connection after a row, as its line on the canvas: red trim, blue jump, green
 * sewn through; faint when the program chose it. The kind is the plan's; without a
 * plan, the one chosen by hand.
 */
function connectionLook(now: LinkChoice, kind: LinkKind | undefined): { kind: LinkKind | undefined; style: CSSProperties | undefined } {
  const k = kind ?? (now === "auto" ? undefined : now);
  if (!k) return { kind: undefined, style: undefined };
  return { kind: k, style: { color: LINK_COLOR[k], opacity: now === "auto" ? 0.55 : 1 } };
}

/** The menu of the connection after an object: trim, jump, sewn through, automatic; the one in force checked. */
export function linkMenu(id: string, now: LinkChoice): MenuItem[] {
  return LINK_CHOICES.map((c) => ({ label: t(`b.link.${c}`), checked: c === now, nova: "b", run: () => runFromPanel("b.setLink", { id, link: c }) }));
}

/** The menu of a row (right click): «Spezza in caratteri» on a lettering not split yet (module k); empty: no menu. */
export function rowMenu(r: SequenceRow): MenuItem[] {
  if (r.letter || !r.text || !canSplit(r.first)) return [];
  const group = r.first.text!.group;
  return [{ label: t("b.letters.split"), nova: "b", run: () => splitLettering(group) }];
}

/** The list itself, from what it shows (no store hooks: the tests draw it in Node). */
export function SequenceView({
  doc,
  selection,
  counts,
  assisted,
  warnings,
  kinds,
  folded,
  lang,
}: {
  doc: StitchDocument;
  selection: string[];
  counts: Map<string, number> | null;
  assisted: boolean;
  /** Objects whose sewn connection to the next stays uncovered (Studio). */
  warnings?: Set<string>;
  /** What the plan does after each object (its connection's colour). */
  kinds?: Map<string, LinkKind>;
  /** Folded groups (Filum's, shared with the canvas). */
  folded?: string[];
  /** The interface language (the rows are drawn again when it changes). */
  lang?: unknown;
}) {
  // NOVAstitch (module q, data, Architect, B69): a lettering being edited: its stitches are being counted
  const writing = useDrafts();
  const rows = useMemo(() => joinOptimized(doc, panelRows(doc, new Set(folded ?? [])), rowOf), [doc, folded]);
  const idsOf = (key: string) => {
    const r = rows.find((x) => x.key === key);
    return r ? (r.kind === "group" ? r.g.ids : r.row.ids) : [];
  };
  const [drag, setDrag] = useState<Drop | null>(null);
  const [menu, setMenu] = useState<{ x: number; y: number; items: MenuItem[] } | null>(null);
  const colors = new Map(doc.threads.map((th) => [th.id, th.color]));
  const selected = new Set(selection);
  const index = indexOf(doc);
  // the handlers keep one identity: a row drawn once is not drawn again for them (memo)
  const hRef = useRef<Handlers | null>(null);
  const [stable] = useState<Handlers>(() => ({
    start: (key) => hRef.current!.start(key),
    over: (key, e) => hRef.current!.over(key, e),
    drop: (key, e) => hRef.current!.drop(key, e),
    end: () => hRef.current!.end(),
    linkMenu: (r, x, y) => hRef.current!.linkMenu(r, x, y),
    rowMenu: (r, x, y) => hRef.current!.rowMenu(r, x, y),
    locked: (r) => hRef.current!.locked(r),
    optMenu: (ids, now, kept, x, y) => hRef.current!.optMenu(ids, now, kept, x, y),
  }));

  const refs = doc.references ?? [];
  if (!rows.length)
    return (
      <div data-nova-anchor="b.panel">
        <div className="hint" style={{ padding: 14 }}>
          {t("b.empty")}
        </div>
        <Images refs={refs} />
      </div>
    );

  const handlers: Handlers = {
    start: (key: string) => setDrag({ key, over: null, at: "above" }),
    over: (key: string, e: DragEvent) => {
      if (!drag) return;
      e.preventDefault();
      const box = (e.currentTarget as HTMLElement).getBoundingClientRect();
      const at = e.clientY < box.top + box.height / 2 ? "above" : "below";
      const over = key === drag.key ? null : key;
      if (drag.over !== over || drag.at !== at) setDrag({ ...drag, over, at });
    },
    drop: (key: string, e: DragEvent) => {
      e.preventDefault();
      const d = drag;
      setDrag(null);
      const target = d && dropOnto(doc, idsOf(d.key), idsOf(key), d.at);
      // NOVAstitch (module 0, PR 4): b.reorder refuses to break Ottimizza's order (its notice says so)
      if (target)
        try {
          runCommand("b.reorder", target);
        } catch (err) {
          if (!(err instanceof CommandError)) throw err;
        }
    },
    end: () => setDrag(null),
    // NOVAstitch (module 0, PR 4 g): a row with Ottimizza's pieces keeps Ottimizza's order and connection
    locked: (r: SequenceRow) => {
      // rev 2231: every object whose order Ottimizza chose, split or whole
      const kept = optimizedIds(doc);
      if (!r.ids.some((id) => kept.has(id))) return false;
      void tellOrderLocked();
      return true;
    },
    linkMenu: (r: SequenceRow, x: number, y: number) => {
      if (!handlers.locked(r)) setMenu({ x, y, items: linkMenu(r.last.id, linkChoice(r.last)) });
    },
    rowMenu: (r: SequenceRow, x: number, y: number) => {
      const items = rowMenu(r);
      if (items.length) setMenu({ x, y, items });
      return items.length > 0;
    },
    optMenu: (ids: string[], now: ShownState, kept: boolean, x: number, y: number) => setMenu({ x, y, items: optimizeMenu(ids, now, kept) }),
  };
  hRef.current = handlers;

  return (
    <div role="list" aria-label={t("b.list")} data-nova-anchor="b.panel">
      {rows.map((e) =>
        e.kind === "group" ? (
          <GroupRow
            key={e.key}
            g={e.g}
            colors={e.g.threads.map((id) => colors.get(id) ?? "transparent")}
            sel={e.g.ids.every((id) => selected.has(id))}
            drop={drag?.over === e.key ? drag.at : null}
            {...groupOpt(doc, index, e.g.ids)}
            h={handlers}
          />
        ) : (
          <Row
            key={e.key}
            r={e.row}
            n={(index.get(e.row.first.id) ?? -1) + 1}
            depth={e.depth}
            color={colors.get(e.row.first.thread) ?? "transparent"}
            sel={e.row.ids.every((id) => selected.has(id))}
            stitches={writing.some((d) => d.group === e.row.first.text?.group) ? undefined : rowStitches(e.row, counts)}
            assisted={assisted}
            drop={drag?.over === e.key ? drag.at : null}
            dragging={drag?.key === e.key}
            warn={!!warnings?.has(e.row.last.id)}
            kind={kinds?.get(e.row.last.id)}
            {...eyeLockOf(doc, index, e.row)}
            lang={lang}
            h={stable}
          />
        ),
      )}
      {menu && <Menu items={menu.items} x={menu.x} y={menu.y} onClose={() => setMenu(null)} />}
      <Images refs={refs} />
    </div>
  );
}

interface Handlers {
  start: (key: string) => void;
  over: (key: string, e: DragEvent) => void;
  drop: (key: string, e: DragEvent) => void;
  /** NOVAstitch (module 0): true, with the notice, on a row whose order Ottimizza keeps. */
  locked: (r: SequenceRow) => boolean;
  end: () => void;
  linkMenu: (r: SequenceRow, x: number, y: number) => void;
  /** The row's own menu (right click); false: it has none. */
  rowMenu: (r: SequenceRow, x: number, y: number) => boolean;
  /** NOVAstitch (module m, B96): the lock's menu (right click on it): Libero, Bloccato, Non ottimizzare. */
  optMenu: (ids: string[], now: ShownState, kept: boolean, x: number, y: number) => void;
}

/** NOVAstitch (module m, B96): the lock's three states to choose from, the one now checked. */
export function optimizeMenu(ids: string[], now: ShownState, kept = now === "fixed"): MenuItem[] {
  // a stitch type Ottimizza leaves as it is (B103): no Libero, it would promise what does not happen
  const shown = now === "fixed" ? "noOptimize" : now;
  return OPTIMIZE_STATES.filter((state) => !kept || state !== "free").map((state) => ({ label: t(`b.opt.${state}.name`), checked: state === shown, nova: "b", run: () => runFromPanel("b.setOptimize", { ids, state }) }));
}

const stop = (e: { stopPropagation(): void }) => e.stopPropagation();

/** The keys held at a click on a row. */
export type ClickKeys = { ctrlKey: boolean; metaKey: boolean; shiftKey: boolean };

/**
 * A click on a row (an object, a lettering, a «Dividi e dirigi» group, a group's header), as on
 * the design (correction 4 of build 0.3.0-2): Ctrl/Cmd or Shift adds the row or takes it away,
 * a click without keys selects only it. The selection is the store's: the design shows the same.
 */
export function rowClick(ids: string[], e?: ClickKeys): void {
  const s = useStore.getState();
  s.select(clickSelection(s.selection, ids, !!e && (e.ctrlKey || e.metaKey || e.shiftKey)));
}

/** A group's lock (module m, B96, B103): its state, and whether all its parts are of a stitch type Ottimizza leaves. */
function groupOpt(doc: StitchDocument, index: ReadonlyMap<string, number>, ids: string[]): { opt: ShownState; kept: boolean } {
  const of = ids.map((id) => doc.objects[index.get(id) ?? -1]).filter((o): o is DesignObject => !!o);
  return { opt: optimizeState(of), kept: allKept(of) };
}

/** A row's eye and lock: all its objects hidden, all locked; the lock's state (module m, B96). */
function eyeLockOf(doc: StitchDocument, index: ReadonlyMap<string, number>, r: SequenceRow): { hidden: boolean; locked: boolean; opt: ShownState; kept: boolean } {
  const objs = r.ids.map((id) => doc.objects[index.get(id) ?? -1]).filter((o): o is DesignObject => !!o);
  const of = objs.length ? objs : [r.first];
  return { hidden: r.ids.length > 0 && of.every((o) => !o.visible), locked: of.every((o) => o.locked), opt: optimizeState(of), kept: allKept(of) };
}

/** Two rows show the same (their objects are the same, unchanged, and so are their fields). */
export function sameRow(a: SequenceRow, b: SequenceRow): boolean {
  return (
    a === b ||
    (a.key === b.key &&
      a.first === b.first &&
      a.last === b.last &&
      a.text === b.text &&
      a.startTie === b.startTie &&
      a.endTie === b.endTie &&
      a.trimAfter === b.trimAfter &&
      a.stopAfter === b.stopAfter &&
      a.start === b.start &&
      a.end === b.end &&
      a.split?.group === b.split?.group &&
      a.split?.name === b.split?.name &&
      a.split?.source === b.split?.source &&
      a.letter?.n === b.letter?.n &&
      a.letter?.char === b.letter?.char &&
      a.ids.length === b.ids.length &&
      a.ids.every((id, i) => id === b.ids[i]))
  );
}

type RowProps = Parameters<typeof RowView>[0];
/** A row is drawn again only when what it shows changed (with 100 objects and more the list stays quick). */
const Row = memo(RowView, (a: RowProps, b: RowProps) => (Object.keys(a) as (keyof RowProps)[]).every((k) => (k === "r" ? sameRow(a.r, b.r) : a[k] === b[k])));

function RowView({
  r,
  n,
  depth,
  color,
  sel,
  stitches,
  assisted,
  drop,
  dragging,
  warn,
  kind,
  hidden,
  locked,
  opt,
  kept,
  h,
}: {
  r: SequenceRow;
  /** Place of its first object in the sewing order, from 1. */
  n: number;
  /** How many groups it is in (its indent). */
  depth: number;
  color: string;
  sel: boolean;
  stitches: number | undefined;
  assisted: boolean;
  drop: "above" | "below" | null;
  dragging: boolean;
  warn: boolean;
  kind: LinkKind | undefined;
  hidden: boolean;
  locked: boolean;
  opt: ShownState;
  kept: boolean;
  lang?: unknown;
  h: Handlers;
}) {
  // NOVAstitch (module m, B11): an object with no name shows its type and number (lib/objectName.ts)
  const own = objectName(r.first, n);
  const text = r.first.text?.content?.split("\n")[0] ?? own;
  const name = r.split ? r.split.name : r.letter ? t("b.letters.row", { char: r.letter.char || "?", text }) : r.text ? text : own;
  // an object selected on the design: its row lights up and comes into view
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (sel) el.current?.scrollIntoView?.({ block: "nearest" });
  }, [sel]);
  const focus = (e?: ClickKeys) => {
    rowClick(r.ids, e);
    focusRow(r.key);
  };
  const tie = (end: "start" | "end") => {
    const o = end === "start" ? r.first : r.last;
    const now = end === "start" ? r.startTie : r.endTie;
    runFromPanel("b.setTies", { id: o.id, ties: withTie(tiesOf(o), end, !now) });
  };
  const tieTitle = (end: "start" | "end", lit: boolean) => (assisted ? t("b.tie.assisted") : t(`b.tie${end === "start" ? "Start" : "End"}.${lit ? "on" : "off"}`));
  return (
    <div
      ref={el}
      role="listitem"
      className={`layer ${depth ? "member" : ""} ${sel ? "sel" : ""} ${hidden ? "hidden-obj" : ""} ${drop ? `drop-${drop}` : ""}`}
      style={{ ...COLUMNS, ...(depth ? ({ "--depth": depth } as CSSProperties) : {}), ...(dragging ? { opacity: 0.5 } : {}) }}
      tabIndex={0}
      data-nova-anchor="b.row"
      onClick={(e) => focus(e)}
      onContextMenu={(e) => {
        if (h.rowMenu(r, e.clientX, e.clientY)) e.preventDefault();
      }}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget || (e.key !== "Enter" && e.key !== " ")) return;
        e.preventDefault();
        focus(e);
      }}
      draggable
      onDragStart={(e) => {
        // NOVAstitch (module 0, PR 5): a locked row is not dragged
        if (locked || h.locked(r)) return void e.preventDefault();
        e.dataTransfer.effectAllowed = "move";
        h.start(r.key);
      }}
      onDragOver={(e) => h.over(r.key, e)}
      onDrop={(e) => h.drop(r.key, e)}
      onDragEnd={h.end}
    >
      <span title={t("b.drag")} data-nova-anchor="b.grip">
        <GripVertical size={12} className="grip" />
      </span>
      <EyeLock ids={r.ids} hidden={hidden} opt={opt} kept={kept} name={name} h={h} />
      <span className="idx">{n}</span>
      <span data-nova-anchor="b.thumb" aria-hidden="true">
        <Thumb o={r.split?.source ?? r.first} color={color} />
      </span>
      <span className="lname" title={name} data-dato>
        {warn && (
          <span data-nova-anchor="b.joinWarning" title={t("b.join.visible")} aria-label={t("b.join.visible")} style={{ color: "var(--warning-text)", marginRight: 4 }}>
            <TriangleAlert size={11} style={{ verticalAlign: -1 }} />
          </span>
        )}
        {r.text && <Type size={11} style={{ verticalAlign: -1, marginRight: 4, opacity: 0.7 }} aria-label={t("b.lettering")} />}
        {/* NOVAstitch (module 0, PR 4 g): an object Ottimizza split into stretches */}
        {((r as OptimizedRow).optimized ?? 0) > 1 && (
          <span data-nova-anchor="b.optimized" title={t("core.sequence.optimized", { n: (r as OptimizedRow).optimized! })} aria-label={t("core.sequence.optimized", { n: (r as OptimizedRow).optimized! })} style={{ marginRight: 4, opacity: 0.7 }}>
            <Split size={11} style={{ verticalAlign: -1 }} />
          </span>
        )}
        {name}
      </span>
      <div style={SECOND_LINE}>
        <span className="idx" data-nova-anchor="b.stitches" title={stitches === undefined ? t("b.stitchesUnknown") : t("b.stitches", { n: stitches })}>
          {stitches ?? "…"}
        </span>
        <span style={{ display: "flex" }}>
          {r.start && (
            <button className="mini" data-nova-anchor="b.startAuto" title={t("b.start.auto")} aria-label={t("b.start.auto")} onClick={(e) => (stop(e), automatic(r, "start"))}>
              <MapPin size={13} />
            </button>
          )}
          {r.end && (
            <button className="mini" data-nova-anchor="b.endAuto" title={t("b.end.auto")} aria-label={t("b.end.auto")} onClick={(e) => (stop(e), automatic(r, "end"))}>
              <MapPinOff size={13} />
            </button>
          )}
        </span>
        <button
          className="mini"
          style={tieStyle(r.startTie)}
          data-nova-anchor="b.tieStart"
          aria-pressed={r.startTie}
          disabled={assisted}
          title={tieTitle("start", r.startTie)}
          aria-label={tieTitle("start", r.startTie)}
          onClick={(e) => (stop(e), tie("start"))}
        >
          <LockStitch size={14} />
        </button>
        <button
          className="mini"
          style={tieStyle(r.endTie, true)}
          data-nova-anchor="b.tieEnd"
          aria-pressed={r.endTie}
          disabled={assisted}
          title={tieTitle("end", r.endTie)}
          aria-label={tieTitle("end", r.endTie)}
          onClick={(e) => (stop(e), tie("end"))}
        >
          <LockStitch size={14} />
        </button>
        {assisted ? (
          <button
            className="mini"
            style={connectionLook(r.trimAfter ? "trim" : "auto", r.trimAfter ? "trim" : kind).style}
            data-nova-anchor="b.trim"
            aria-pressed={r.trimAfter}
            title={t(r.trimAfter ? "b.trim.on" : "b.trim.off")}
            aria-label={t(r.trimAfter ? "b.trim.on" : "b.trim.off")}
            onClick={(e) => (stop(e), h.locked(r) || runFromPanel("b.setTrimAfter", { id: r.last.id, value: !r.trimAfter }))}
          >
            <Trim size={14} />
          </button>
        ) : (
          (() => {
            // Studio: the connection after the row, chosen in a menu
            const now = linkChoice(r.last);
            const look = connectionLook(now, kind);
            const Icon = look.kind ? KIND_ICON[look.kind] : Trim;
            return (
              <button
                className={`mini ${look.kind ? "" : "mixed"}`}
                style={look.style}
                data-kind={look.kind}
                data-nova-anchor="b.trim"
                aria-haspopup="menu"
                title={t(`b.link.now.${now}`)}
                aria-label={t(`b.link.now.${now}`)}
                onClick={(e) => (stop(e), h.linkMenu(r, e.clientX, e.clientY))}
              >
                <Icon size={14} />
              </button>
            );
          })()
        )}
        <button
          className={`mini ${r.stopAfter ? "" : "mixed"}`}
          style={r.stopAfter ? on : undefined}
          data-nova-anchor="b.stop"
          aria-pressed={r.stopAfter}
          title={t(r.stopAfter ? "b.stop.on" : "b.stop.off")}
          aria-label={t(r.stopAfter ? "b.stop.on" : "b.stop.off")}
          onClick={(e) => (stop(e), runFromPanel("b.setStopAfter", { id: r.last.id, value: !r.stopAfter }))}
        >
          <MachineStop size={14} />
        </button>
      </div>
    </div>
  );
}

/** The eye and the lock of a row or a group (as in Filum's Layers; alt-click on the eye: show only this). */
function EyeLock({ ids, hidden, opt, kept, some, name, h }: { ids: string[]; hidden: boolean; opt: ShownState; kept: boolean; some?: { visible: boolean }; name: string; h: Handlers }) {
  const shown = opt === "mixed" ? "locked" : opt === "fixed" ? "noOptimize" : opt;
  return (
    <>
      <button
        className={`mini ${some?.visible ? "mixed" : ""}`}
        data-nova-anchor="b.eye"
        title={t(hidden ? "b.eye.show" : "b.eye.hide", { name })}
        aria-label={t(hidden ? "b.eye.show" : "b.eye.hide", { name })}
        aria-pressed={!hidden}
        onClick={(e) => {
          stop(e);
          if (e.altKey) runFromPanel("b.showOnly", { ids });
          else runFromPanel("b.setVisible", { ids, visible: hidden });
        }}
      >
        {hidden ? <EyeOff size={14} /> : <Eye size={14} />}
      </button>
      {/* NOVAstitch (module 0, PR 5; module m, B96): the lock's three states, Libero, Bloccato, Non ottimizzare; the
          click goes to the next, the right click chooses; its tip says what the state does */}
      <button
        className={`mini ${opt === "mixed" ? "mixed" : ""}`}
        data-nova-anchor="b.lock"
        title={t(`b.opt.${opt}`)}
        aria-label={t(`b.opt.${opt === "mixed" ? "mixed" : shown}.label`, { name })}
        aria-pressed={opt === "locked"}
        onClick={(e) => (stop(e), runFromPanel("b.setOptimize", { ids, state: nextOptimize(opt, kept) }))}
        onContextMenu={(e) => (stop(e), e.preventDefault(), h.optMenu(ids, opt, kept, e.clientX, e.clientY))}
      >
        {opt === "noOptimize" || opt === "fixed" ? <NoOptimize size={13} /> : opt === "free" ? <Unlock size={13} /> : <Lock size={13} />}
      </button>
    </>
  );
}

/** The start or end of a row back to automatic: an object's own field, or a «Dividi e dirigi» group's (module m's command). */
function automatic(r: SequenceRow, which: "start" | "end"): void {
  if (r.split) {
    const g = useStore.getState().doc.nova?.splitGroups?.find((x) => x.id === r.split!.group);
    // NOVAstitch (module m, B123 point 2): as the pins, off the main thread in the app
    if (g) setEnds({ group: g.id, start: which === "start" ? null : g.start, end: which === "end" ? null : g.end });
    return;
  }
  if (which === "start") runFromPanel("b.setStart", { id: r.first.id, point: null });
  else runFromPanel("b.setEnd", { id: r.last.id, point: null });
}

/** A group's header: fold, name (double-click to rename), eye, lock; dragging it moves all of it. */
function GroupRow({ g, colors, sel, drop, opt, kept, h }: { g: GroupLayerRow; colors: string[]; sel: boolean; drop: "above" | "below" | null; opt: ShownState; kept: boolean; h: Handlers }) {
  const [renaming, setRenaming] = useState(false);
  const select = (e?: ClickKeys) => rowClick(g.ids, e);
  return (
    <div
      role="listitem"
      className={`layer group-head ${g.depth ? "member" : ""} ${sel ? "sel" : ""} ${g.visible === "none" ? "hidden-obj" : ""} ${drop ? `drop-${drop}` : ""}`}
      style={{ ...GROUP_COLUMNS, ...(g.depth ? ({ "--depth": g.depth } as CSSProperties) : {}) }}
      tabIndex={0}
      data-nova-anchor="b.group"
      onClick={(e) => select(e)}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return;
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") setGroupsFolded([g.group], e.key === "ArrowLeft");
        else if (e.key === "F2") setRenaming(true);
        else if (e.key === "Enter") select(e);
        else return;
        e.preventDefault();
      }}
      draggable={!renaming}
      onDragStart={(e) => {
        // NOVAstitch (module 0, PR 5): a locked group is not dragged
        if (g.locked === "all") return void e.preventDefault();
        e.dataTransfer.effectAllowed = "move";
        h.start(g.key);
      }}
      onDragOver={(e) => h.over(g.key, e)}
      onDrop={(e) => h.drop(g.key, e)}
      onDragEnd={h.end}
    >
      <span title={t("b.drag")}>
        <GripVertical size={12} className="grip" />
      </span>
      <button
        className={`mini fold ${g.folded ? "" : "open"}`}
        data-nova-anchor="b.groupFold"
        aria-expanded={!g.folded}
        title={t(g.folded ? "b.group.unfold" : "b.group.fold")}
        aria-label={t(g.folded ? "b.group.unfold" : "b.group.fold")}
        onClick={(e) => (stop(e), setGroupsFolded([g.group], !g.folded))}
      >
        <ChevronRight size={14} />
      </button>
      <span className="lname" title={t("b.group.rename", { name: g.name })} data-dato onDoubleClick={() => setRenaming(true)}>
        {renaming ? (
          <input
            autoFocus
            defaultValue={g.name}
            aria-label={t("b.group.name")}
            onClick={stop}
            onBlur={(e) => {
              runFromPanel("b.renameGroup", { group: g.group, name: e.target.value });
              setRenaming(false);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") (e.target as HTMLInputElement).blur();
              if (e.key === "Escape") setRenaming(false);
            }}
          />
        ) : (
          <>
            {g.name}
            <span className="grp-n">{g.count}</span>
            <span className="grp-sw" aria-hidden="true">
              {colors.slice(0, 5).map((c, k) => (
                <i key={k} style={{ background: c }} />
              ))}
            </span>
          </>
        )}
      </span>
      <EyeLock ids={g.ids} hidden={g.visible === "none"} opt={opt} kept={kept} some={{ visible: g.visible === "some" }} name={g.name} h={h} />
    </div>
  );
}

/** The pictures to trace over, at the bottom: preview, eye, lock, order, remove, add (Filum's reference actions). */
function Images({ refs }: { refs: ReferenceImage[] }) {
  const add = async () => {
    const f = await openFile([{ name: t("b.images.files"), extensions: ["png", "jpg", "jpeg", "webp", "bmp", "gif"] }]);
    if (f) await addReference(f.name, f.bytes);
  };
  return (
    <div className="refs" data-nova-anchor="b.images">
      <div className="refs-head">
        <span>{t("b.images.title")}</span>
        <button className="mini" data-nova-anchor="b.imageAdd" title={t("b.images.add")} aria-label={t("b.images.add")} onClick={add}>
          <ImagePlus size={14} />
        </button>
      </div>
      {!refs.length && <div className="hint refs-empty">{t("b.images.empty")}</div>}
      {[...refs].reverse().map((r) => (
        <div key={r.id} className={`layer ref-row ${r.visible ? "" : "hidden-obj"}`} data-nova-anchor="b.image">
          <img className="thumb ref-thumb" src={r.src} alt="" />
          <span className="lname" title={r.name} data-dato>
            {r.name}
          </span>
          <span className="stat">{Math.round(r.opacity * 100)}%</span>
          <button className="mini" title={t(r.locked ? "b.lock.off" : "b.lock.on", { name: r.name })} aria-label={t(r.locked ? "b.lock.off" : "b.lock.on", { name: r.name })} onClick={() => updateReference(r.id, { locked: !r.locked })}>
            {r.locked ? <Lock size={13} /> : <Unlock size={13} />}
          </button>
          <button className="mini" title={t(r.visible ? "b.images.hide" : "b.images.show", { name: r.name })} aria-label={t(r.visible ? "b.images.hide" : "b.images.show", { name: r.name })} onClick={() => updateReference(r.id, { visible: !r.visible })}>
            {r.visible ? <Eye size={14} /> : <EyeOff size={14} />}
          </button>
          <button className="mini" title={t("b.images.up")} aria-label={t("b.images.up")} onClick={() => moveReference(r.id, 1)}>
            <ChevronUp size={14} />
          </button>
          <button className="mini" title={t("b.images.down")} aria-label={t("b.images.down")} onClick={() => moveReference(r.id, -1)}>
            <ChevronDown size={14} />
          </button>
          <button className="mini" title={t("b.images.remove", { name: r.name })} aria-label={t("b.images.remove", { name: r.name })} onClick={() => removeReference(r.id)}>
            <Trash2 size={13} />
          </button>
        </div>
      ))}
    </div>
  );
}
