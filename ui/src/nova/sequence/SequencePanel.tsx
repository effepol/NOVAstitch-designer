// Module b: the «Sequence» panel, a tab registered beside Filum's Layers and Issues.
// One row per object in sewing order (a lettering is one row); per row the
// lock stitches at the start and end, trim after, stop after and the stitch
// count from the plan. Every change goes through a command (one undo step);
// dragging a row reorders on the drop, with b.reorder.

import { useEffect, useMemo, useRef, useState, type CSSProperties, type DragEvent } from "react";
import { ChevronDown, ChevronRight, ChevronUp, Eye, EyeOff, GripVertical, ImagePlus, Lock, MapPin, MapPinOff, Trash2, TriangleAlert, Type, Unlock } from "lucide-react";
import { objectBounds, pathsToPath2D, satinOutline } from "../../lib/geometry";
import { addReference, moveReference, removeReference, updateReference } from "../../lib/references";
import { openFile } from "../../lib/platform";
import { setGroupsFolded } from "../../components/Dock";
import type { GroupLayerRow } from "../../lib/layerRows";
import { Jump, LockStitch, MachineStop, StitchRunning, Trim } from "../../icons/stitch";
import { Menu } from "../../components/MenuBar";
import type { MenuItem } from "../../components/menuModel";
import { planOf, useStore } from "../../store";
import type { DesignObject, ReferenceImage, StitchDocument } from "../../types";
import { runCommand } from "../core/commands";
import { currentMode } from "../core/mode";
import { t, useLanguage } from "../core/i18n";
import { LINK_CHOICES, linkChoice, withTie, tiesOf, type LinkChoice } from "./commands";
import { focusRow } from "./events";
import { dropOnto, panelRows, rowStitches, stitchesPerObject, uncoveredJoins, type SequenceRow } from "./rows";
import { LINK_COLOR, TIE_COLOR, linkKinds, type LinkKind } from "./overlay";
import "./texts";

// two lines: grip, eye, lock, place, preview, name; under the name, at the right: stitches,
// start/end, lock stitches, connection, stop (the panel is narrow: the name keeps its room)
const COLUMNS: CSSProperties = { gridTemplateColumns: "12px 18px 18px 20px 22px minmax(0, 1fr)", height: "auto", minHeight: 33, rowGap: 0, paddingTop: 2, paddingBottom: 2 };
const SECOND_LINE: CSSProperties = { gridColumn: "4 / -1", display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 2 };
// grip, fold, name, lock, eye
const GROUP_COLUMNS: CSSProperties = { gridTemplateColumns: "12px 22px minmax(0, 1fr) 18px 18px" };
const on: CSSProperties = { color: "var(--accent)" };

type Drop = { key: string; over: string | null; at: "above" | "below" };

export function SequencePanel() {
  useLanguage();
  const doc = useStore((s) => s.doc);
  const selection = useStore((s) => s.selection);
  const folded = useStore((s) => s.foldedGroups);
  useStore((s) => s.plan);
  // the plan of this very document, else the last counts known (by object id) while it is planned
  const last = useRef<Map<string, number> | null>(null);
  const plan = planOf.get(doc);
  const counts = useMemo(() => (plan ? (last.current = stitchesPerObject(doc, plan)) : last.current), [doc, plan]);
  const assisted = currentMode() === "assisted";
  // Studio: a sewn connection chosen by hand that stays uncovered warns on its object
  const warnings = useMemo(() => uncoveredJoins(doc, plan, assisted), [doc, plan, assisted]);
  // what the plan does after each row, for the colour of its connection icon
  const kinds = useMemo(() => linkKinds(doc, plan), [doc, plan]);
  return <SequenceView doc={doc} selection={selection} counts={counts} assisted={assisted} warnings={warnings} kinds={kinds} folded={folded} />;
}

const KIND_ICON = { trim: Trim, jump: Jump, join: StitchRunning };
/** A lock stitch icon: green on, red off (Signor Poletti, 25/11). */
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
  return LINK_CHOICES.map((c) => ({ label: t(`b.link.${c}`), checked: c === now, nova: "b", run: () => runCommand("b.setLink", { id, link: c }) }));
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
}) {
  const rows = useMemo(() => panelRows(doc, new Set(folded ?? [])), [doc, folded]);
  const idsOf = (key: string) => {
    const r = rows.find((x) => x.key === key);
    return r ? (r.kind === "group" ? r.g.ids : r.row.ids) : [];
  };
  const [drag, setDrag] = useState<Drop | null>(null);
  const [menu, setMenu] = useState<{ x: number; y: number; items: MenuItem[] } | null>(null);
  const colors = new Map(doc.threads.map((th) => [th.id, th.color]));
  const selected = new Set(selection);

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

  const handlers = {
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
      if (target) runCommand("b.reorder", target);
    },
    end: () => setDrag(null),
    linkMenu: (r: SequenceRow, x: number, y: number) => setMenu({ x, y, items: linkMenu(r.last.id, linkChoice(r.last)) }),
  };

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
            h={handlers}
          />
        ) : (
          <Row
            key={e.key}
            r={e.row}
            n={doc.objects.findIndex((o) => o.id === e.row.first.id) + 1}
            depth={e.depth}
            color={colors.get(e.row.first.thread) ?? "transparent"}
            sel={e.row.ids.every((id) => selected.has(id))}
            stitches={rowStitches(e.row, counts)}
            assisted={assisted}
            drop={drag?.over === e.key ? drag.at : null}
            dragging={drag?.key === e.key}
            warn={!!warnings?.has(e.row.last.id)}
            kind={kinds?.get(e.row.last.id)}
            h={handlers}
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
  end: () => void;
  linkMenu: (r: SequenceRow, x: number, y: number) => void;
}

const stop = (e: { stopPropagation(): void }) => e.stopPropagation();

function Row({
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
  h: Handlers;
}) {
  const name = r.text ? (r.first.text?.content?.split("\n")[0] ?? r.first.name) : r.first.name;
  // an object selected on the design: its row lights up and comes into view
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (sel) el.current?.scrollIntoView?.({ block: "nearest" });
  }, [sel]);
  const focus = () => {
    useStore.getState().select(r.ids);
    focusRow(r.key);
  };
  const tie = (end: "start" | "end") => {
    const o = end === "start" ? r.first : r.last;
    const now = end === "start" ? r.startTie : r.endTie;
    runCommand("b.setTies", { id: o.id, ties: withTie(tiesOf(o), end, !now) });
  };
  const objs = useStore.getState().doc.objects.filter((o) => r.ids.includes(o.id));
  const hidden = r.ids.length > 0 && (objs.length ? objs : [r.first]).every((o) => !o.visible);
  const locked = (objs.length ? objs : [r.first]).every((o) => o.locked);
  const tieTitle = (end: "start" | "end", lit: boolean) => (assisted ? t("b.tie.assisted") : t(`b.tie${end === "start" ? "Start" : "End"}.${lit ? "on" : "off"}`));
  return (
    <div
      ref={el}
      role="listitem"
      className={`layer ${depth ? "member" : ""} ${sel ? "sel" : ""} ${hidden ? "hidden-obj" : ""} ${drop ? `drop-${drop}` : ""}`}
      style={{ ...COLUMNS, ...(depth ? ({ "--depth": depth } as CSSProperties) : {}), ...(dragging ? { opacity: 0.5 } : {}) }}
      tabIndex={0}
      data-nova-anchor="b.row"
      onClick={focus}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget || (e.key !== "Enter" && e.key !== " ")) return;
        e.preventDefault();
        focus();
      }}
      draggable
      onDragStart={(e) => {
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
      <EyeLock ids={r.ids} hidden={hidden} locked={locked} name={r.first.name} />
      <span className="idx">{n}</span>
      <Thumb o={r.first} color={color} />
      <span className="lname" title={name} data-dato>
        {warn && (
          <span data-nova-anchor="b.joinWarning" title={t("b.join.visible")} aria-label={t("b.join.visible")} style={{ color: "var(--warning-text)", marginRight: 4 }}>
            <TriangleAlert size={11} style={{ verticalAlign: -1 }} />
          </span>
        )}
        {r.text && <Type size={11} style={{ verticalAlign: -1, marginRight: 4, opacity: 0.7 }} aria-label={t("b.lettering")} />}
        {name}
      </span>
      <div style={SECOND_LINE}>
        <span className="idx" data-nova-anchor="b.stitches" title={stitches === undefined ? t("b.stitchesUnknown") : t("b.stitches", { n: stitches })}>
          {stitches ?? "…"}
        </span>
        <span style={{ display: "flex" }}>
          {r.start && (
            <button className="mini" data-nova-anchor="b.startAuto" title={t("b.start.auto")} aria-label={t("b.start.auto")} onClick={(e) => (stop(e), runCommand("b.setStart", { id: r.first.id, point: null }))}>
              <MapPin size={13} />
            </button>
          )}
          {r.end && (
            <button className="mini" data-nova-anchor="b.endAuto" title={t("b.end.auto")} aria-label={t("b.end.auto")} onClick={(e) => (stop(e), runCommand("b.setEnd", { id: r.last.id, point: null }))}>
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
            onClick={(e) => (stop(e), runCommand("b.setTrimAfter", { id: r.last.id, value: !r.trimAfter }))}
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
          onClick={(e) => (stop(e), runCommand("b.setStopAfter", { id: r.last.id, value: !r.stopAfter }))}
        >
          <MachineStop size={14} />
        </button>
      </div>
    </div>
  );
}

/** The eye and the lock of a row or a group (as in Filum's Layers; alt-click on the eye: show only this). */
function EyeLock({ ids, hidden, locked, some, name }: { ids: string[]; hidden: boolean; locked: boolean; some?: { visible: boolean; locked: boolean }; name: string }) {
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
          if (e.altKey) runCommand("b.showOnly", { ids });
          else runCommand("b.setVisible", { ids, visible: hidden });
        }}
      >
        {hidden ? <EyeOff size={14} /> : <Eye size={14} />}
      </button>
      <button
        className={`mini ${some?.locked ? "mixed" : ""}`}
        data-nova-anchor="b.lock"
        title={t(locked ? "b.lock.off" : "b.lock.on", { name })}
        aria-label={t(locked ? "b.lock.off" : "b.lock.on", { name })}
        aria-pressed={locked}
        onClick={(e) => (stop(e), runCommand("b.setLocked", { ids, locked: !locked }))}
      >
        {locked ? <Lock size={13} /> : <Unlock size={13} />}
      </button>
    </>
  );
}

/** A small picture of the object in its thread's colour (as Filum's Layers draw it). */
function Thumb({ o, color }: { o: DesignObject; color: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    const ctx = c?.getContext?.("2d");
    if (!c || !ctx) return;
    const dpr = window.devicePixelRatio || 1;
    c.width = 20 * dpr;
    c.height = 20 * dpr;
    ctx.clearRect(0, 0, c.width, c.height);
    const b = objectBounds(o);
    if (!b) return;
    const k = (16 * dpr) / Math.max(b.w, b.h, 0.1);
    ctx.setTransform(k, 0, 0, k, (c.width - b.w * k) / 2 - b.x * k, (c.height - b.h * k) / 2 - b.y * k);
    if (o.stitch.type === "satin") {
      const p = satinOutline(o);
      ctx.fillStyle = color;
      if (p) ctx.fill(p, "evenodd");
    } else if (o.stitch.type === "running" || o.stitch.type === "manual") {
      ctx.strokeStyle = color;
      ctx.lineWidth = (1.6 / k) * dpr;
      ctx.stroke(pathsToPath2D(o.paths));
    } else {
      ctx.fillStyle = color;
      ctx.fill(pathsToPath2D(o.paths), "evenodd");
    }
  }, [o, color]);
  return <canvas ref={ref} className="thumb" data-nova-anchor="b.thumb" aria-hidden="true" style={{ width: 20, height: 20 }} />;
}

/** A group's header: fold, name (double-click to rename), eye, lock; dragging it moves all of it. */
function GroupRow({ g, colors, sel, drop, h }: { g: GroupLayerRow; colors: string[]; sel: boolean; drop: "above" | "below" | null; h: Handlers }) {
  const [renaming, setRenaming] = useState(false);
  const select = () => useStore.getState().select(g.ids);
  return (
    <div
      role="listitem"
      className={`layer group-head ${g.depth ? "member" : ""} ${sel ? "sel" : ""} ${g.visible === "none" ? "hidden-obj" : ""} ${drop ? `drop-${drop}` : ""}`}
      style={{ ...GROUP_COLUMNS, ...(g.depth ? ({ "--depth": g.depth } as CSSProperties) : {}) }}
      tabIndex={0}
      data-nova-anchor="b.group"
      onClick={select}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return;
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") setGroupsFolded([g.group], e.key === "ArrowLeft");
        else if (e.key === "F2") setRenaming(true);
        else if (e.key === "Enter") select();
        else return;
        e.preventDefault();
      }}
      draggable={!renaming}
      onDragStart={(e) => {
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
              runCommand("b.renameGroup", { group: g.group, name: e.target.value });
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
      <EyeLock ids={g.ids} hidden={g.visible === "none"} locked={g.locked === "all"} some={{ visible: g.visible === "some", locked: g.locked === "some" }} name={g.name} />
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
          <button className="mini" title={t(r.visible ? "b.eye.hide" : "b.eye.show", { name: r.name })} aria-label={t(r.visible ? "b.eye.hide" : "b.eye.show", { name: r.name })} onClick={() => updateReference(r.id, { visible: !r.visible })}>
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
