// Module q: the window to choose a variety: families at the left, the search,
// a picture for each. Pointing at one tries it on the object; a click applies
// it (one undo step); Esc leaves everything as it was. It stands beside the
// properties and does not cover the design.

import { X } from "lucide-react";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent as Key } from "react";
import { createPortal } from "react-dom";
import { useMovable } from "../../components/ui";
import { engine } from "../../engine/client";
import { planOf, useStore } from "../../store";
import { t } from "../core/i18n";
import { withShownThreadNames } from "../core/engineThreads";
import { isDesktop, openUserFolder, reloadVarieties } from "../varieties/load";
import type { VarietyKind } from "../varieties/varieties";
import { openCatalogue } from "./catalogue";
import { familiesIn, onShelf, search, tried, type Item, type Shelf } from "./items";
import { keptNow, onKept, toggleStar } from "./kept";
import { Picture } from "./Picture";
import { createPreview } from "./preview";

/** How long the pointer stays on a picture before it is tried (ms): not every one it crosses. */
const STAY = 140;

const io = {
  doc: () => useStore.getState().doc,
  shown: () => useStore.getState().plan,
  show: (plan: ReturnType<typeof useStore.getState>["plan"]) => useStore.setState({ plan }),
  own: (doc: Parameters<typeof planOf.get>[0]) => planOf.get(doc),
  plan: (doc: Parameters<typeof engine.planDetached>[0]) => engine.planDetached(doc).then(withShownThreadNames),
};

interface Props {
  kind: VarietyKind;
  items: Item[];
  targets: string[];
  objectId: string;
  /** The properties it stands beside. */
  beside: Element | null;
  onPick: (i: Item) => void;
  onClose: () => void;
}

function Tile({ i, kind, starred, first, onOver, onOut, onPick }: { i: Item; kind: VarietyKind; starred: boolean; first: boolean; onOver: () => void; onOut: () => void; onPick: () => void }) {
  return (
    <div data-q-tile={i.key} onPointerEnter={onOver} onPointerLeave={onOut} style={{ position: "relative", borderRadius: "var(--r-md)", background: "var(--bg)", outline: i.on ? "2px solid var(--accent)" : undefined }}>
      <button
        type="button"
        data-nova-anchor="n.item"
        aria-pressed={i.on}
        tabIndex={first ? 0 : -1}
        title={i.key === "normale" ? t("n.normal.title") : i.warning ? `${i.name}\n⚠ ${i.warning}` : i.name}
        onClick={onPick}
        onFocus={(e) => e.currentTarget.matches(":focus-visible") && onOver()}
        onBlur={onOut}
        style={{ display: "block", width: "100%", padding: 4, border: 0, background: "none", color: "var(--text)", font: "inherit", textAlign: "left", cursor: "pointer", borderRadius: "var(--r-md)" }}
      >
        <Picture kind={kind} data={i.data} width="100%" height={kind === "tatami" ? 96 : 42} />
        <span style={{ display: "block", padding: "4px 2px 0", overflowWrap: "anywhere" }}>
          {i.name}
          {i.warning && <span data-q-warned role="img" aria-label={i.warning}> ⚠</span>}
        </span>
      </button>
      <button
        type="button"
        data-q-star
        tabIndex={-1}
        aria-pressed={starred}
        title={t(starred ? "q.w.unstar" : "q.w.star", { name: i.name })}
        aria-label={t(starred ? "q.w.unstar" : "q.w.star", { name: i.name })}
        onClick={() => toggleStar(i.key)}
        // on the picture, whose colours are the same in both themes
        style={{ position: "absolute", top: 6, right: 6, width: 24, height: 24, border: 0, padding: 0, background: "none", cursor: "pointer", fontSize: 17, lineHeight: "24px", color: starred ? "#ffc93c" : "#ffffff", textShadow: "0 0 3px #000000, 0 0 2px #000000" }}
      >
        {starred ? "★" : "☆"}
      </button>
    </div>
  );
}

export function VarietyWindow({ kind, items, targets, objectId, beside, onPick, onClose }: Props) {
  const mv = useMovable("q.varieties");
  const { starred } = useSyncExternalStore(onKept, keptNow, keptNow);
  const vector = useStore((s) => s.viewMode === "vector");
  const [text, setText] = useState("");
  const [shelf, setShelf] = useState<Shelf>("all");
  const [over, setOver] = useState<Item | null>(null);
  const [preview] = useState(() => createPreview(io));
  const grid = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const shown = useMemo(() => search(onShelf(items, shelf, starred), text), [items, shelf, starred, text]);
  const close = useRef(onClose);
  close.current = onClose;

  // Esc is this window's, wherever the keyboard is
  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopImmediatePropagation();
      e.preventDefault();
      close.current();
    };
    window.addEventListener("keydown", esc, true);
    return () => window.removeEventListener("keydown", esc, true);
  }, []);
  // closed, or on another object: its own stitches again
  useEffect(
    () => () => {
      clearTimeout(timer.current);
      preview.back();
    },
    [preview, objectId, vector],
  );

  const later = (fn: () => void) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(fn, STAY);
  };
  const pick = (i: Item) => {
    clearTimeout(timer.current);
    preview.settle(() => onPick(i));
    onClose();
  };
  const arrows = (e: Key<HTMLDivElement>) => {
    const tiles = [...(grid.current?.querySelectorAll<HTMLElement>("[data-nova-anchor='n.item']") ?? [])];
    const at = tiles.indexOf(document.activeElement as HTMLElement);
    if (at < 0 && !(e.key === "ArrowDown" && (e.target as HTMLElement).tagName === "INPUT")) return;
    const top = tiles[0]?.getBoundingClientRect().top;
    const across = Math.max(1, tiles.filter((x) => x.getBoundingClientRect().top === top).length);
    const to = at < 0 ? 0 : { ArrowRight: at + 1, ArrowLeft: at - 1, ArrowDown: at + across, ArrowUp: at - across, Home: 0, End: tiles.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    tiles[Math.max(0, Math.min(tiles.length - 1, to))]?.focus();
  };

  const left = beside?.getBoundingClientRect().left ?? window.innerWidth;
  const shelves: { id: Shelf; name: string }[] = [
    { id: "all", name: t("q.w.all") },
    { id: "starred", name: `★ ${t("q.w.starred")}` },
    { id: "mine", name: t("q.w.mine") },
    ...familiesIn(items).map((f) => ({ id: f, name: t(`q.w.family.${f}`) })),
  ];
  return createPortal(
    <div
      className="dialog"
      role="dialog"
      aria-label={t("n.title")}
      data-nova="q"
      data-q-window
      data-movable
      // what is typed or pressed here is not for the canvas
      onKeyDown={(e) => {
        arrows(e);
        e.stopPropagation();
      }}
      style={{
        position: "fixed",
        zIndex: "var(--z-dialog)",
        top: "12vh",
        right: Math.max(8, window.innerWidth - left + 12),
        width: `min(620px, ${Math.max(420, left - 24)}px)`,
        height: "min(760px, 80vh)",
        ...(mv.moved ? { transform: `translate(${mv.off[0]}px, ${mv.off[1]}px)` } : {}),
      }}
    >
      <div className="dialog-head" {...mv.grip}>
        <h2>{t("n.title")}</h2>
        <span className="hint" style={{ whiteSpace: "nowrap" }}>
          {t(`q.w.for.${kind}`, { n: items.length })}
        </span>
        <input
          className="input"
          type="search"
          autoFocus
          style={{ flex: 1, minWidth: 0 }}
          value={text}
          placeholder={t("q.w.search")}
          aria-label={t("q.w.search")}
          onChange={(e) => setText(e.target.value)}
        />
        <button type="button" className="icon-btn dialog-close" onClick={onClose} title={t("filum.pannelli.close_esc")} aria-label={t("filum.pannelli.close")}>
          <X size={16} />
        </button>
      </div>
      <div style={{ display: "flex", flex: 1, minHeight: 0, borderTop: "1px solid var(--border)" }}>
        <nav aria-label={t("q.w.families")} style={{ width: 146, flex: "none", overflowY: "auto", padding: 8, borderRight: "1px solid var(--border)", display: "flex", flexDirection: "column", gap: 2 }}>
          {shelves.map((s) => (
            <button key={s.id} type="button" data-q-shelf={s.id} className={`btn sm${shelf === s.id ? " primary" : " ghost"}`} aria-pressed={shelf === s.id} style={{ justifyContent: "flex-start", textAlign: "left", whiteSpace: "normal", height: "auto", minHeight: 28, flex: "none" }} onClick={() => setShelf(s.id)}>
              {s.name}
            </button>
          ))}
        </nav>
        <div ref={grid} data-q-tiles style={{ flex: 1, overflowY: "auto", padding: 10, display: "grid", gridTemplateColumns: `repeat(auto-fill, minmax(${kind === "tatami" ? 112 : 144}px, 1fr))`, gap: 8, alignContent: "start" }}>
          {shown.map((i, n) => (
            <Tile
              key={i.key}
              i={i}
              kind={kind}
              starred={starred.includes(i.key)}
              first={n === 0}
              onOver={() => {
                setOver(i);
                if (!vector) later(() => preview.show(tried(i, targets)));
              }}
              onOut={() => {
                setOver(null);
                later(preview.back);
              }}
              onPick={() => pick(i)}
            />
          ))}
          {shown.length === 0 && (
            <p className="hint" style={{ gridColumn: "1 / -1" }}>
              {shelf === "starred" && !text ? t("q.w.none.starred") : shelf === "all" ? t("q.w.none") : t("q.w.none.here", { name: shelves.find((s) => s.id === shelf)?.name ?? "" })}
            </p>
          )}
        </div>
      </div>
      <div className="dialog-foot" style={{ alignItems: "center" }}>
        {/* two lines always, so the window does not move when a warning comes */}
        <span className="hint" data-q-foot style={{ flex: 1, height: "3em", lineHeight: 1.3, display: "flex", alignItems: "center" }}>
          {over?.warning ? `⚠ ${over.name}: ${over.warning}` : t(vector ? "q.w.hint.vector" : "q.w.hint")}
        </span>
        <button type="button" className="btn sm ghost" data-q-catalogue title={t("q.w.catalogue.title")} onClick={() => void openCatalogue()}>
          {t("q.w.catalogue")}
        </button>
        {isDesktop() && (
          <>
            <button type="button" className="btn sm ghost" data-nova-anchor="n.folder.open" title={t("n.folder.open.title")} onClick={() => void openUserFolder().catch((e) => console.error("nova: varieties folder", e))}>
              {t("n.folder.open")}
            </button>
            <button type="button" className="btn sm ghost" data-nova-anchor="n.folder.reload" title={t("n.folder.reload.title")} onClick={() => void reloadVarieties()}>
              {t("n.folder.reload")}
            </button>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
