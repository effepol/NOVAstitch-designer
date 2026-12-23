// Module n: the «Varietà» list in Filum's tatami and satin sections (module 0's
// hook registerStitchFields): an entry per variety with its picture and name,
// the one in use highlighted; «Casuale» with its ranges and seed; «Bisatin»
// in the satin. Every choice is one undo step (runCommand) and is recorded in
// nova.edited. Not on a satin over foam (n.11).

import { useEffect, useState, useSyncExternalStore } from "react";
import { Num, Row, Toggle } from "../../components/ui";
import { runCommand } from "../core/commands";
import { t, useLanguage } from "../core/i18n";
import type { StitchSectionProps } from "../core/stitchTypes";
import { engine } from "../../engine/client";
import type { StitchParams } from "../../types";
import { isDesktop, openUserFolder, reloadVarieties } from "./load";
import { LINE_COLOR, thumbnail, type PlanFn } from "./thumbs";
import {
  BISATIN_KEY,
  CARVE_SIZE,
  CARVE_SIZE_KEY,
  baseCarvings,
  carveId,
  carvePatch,
  carvingOf,
  NORMAL_ID,
  RANDOM_LENGTHS,
  RANDOM_OFFSETS,
  RANGE_KEYS,
  SEED_KEY,
  bisatinPatch,
  kindOf,
  nextSeed,
  onVarietyList,
  randomOn,
  randomPatch,
  varietyInUse,
  varietyList,
  varietyPatch,
  varietyVersion,
  type Patch,
  type VarietyKind,
} from "./varieties";
import { isMyVariety, MyVarieties } from "../variety-creator/MyVarieties";

/** The pictures come from the engine's export plan (it does not replace the editor's plan). */
const enginePlan: PlanFn = (doc) => engine.exportPlan(doc);

export const SET_COMMAND = "n.variety.set";

function Thumb({ id, kind, patch }: { id: string; kind: VarietyKind; patch: Patch }) {
  const [svg, setSvg] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    thumbnail(id, kind, patch, enginePlan).then(
      (s) => live && setSvg(s),
      () => {},
    );
    return () => {
      live = false;
    };
    // the picture belongs to the variety: made once
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, kind]);
  return <ThumbView kind={kind} svg={svg} />;
}

/** The picture inline (not an <img>, where the theme's colours do not reach): its lines take the
 *  theme's text colour and change with the theme by themselves (c.3). The SVG is ours: numbers only. */
export function ThumbView({ kind, svg }: { kind: VarietyKind; svg: string | null }) {
  const box = { width: kind === "satin" ? 64 : 48, height: kind === "satin" ? 18 : 48, display: "block", color: LINE_COLOR } as const;
  return svg ? <span style={box} data-nova-thumb={kind} dangerouslySetInnerHTML={{ __html: svg }} /> : <span style={box} />;
}

export interface Entry {
  id: string;
  name: string;
  patch: Patch;
  /** The picture's fields, when they differ from the patch (a carving: a smaller size, so the motif shows on the sample). */
  thumb?: Patch;
}

/** The carving's size on the 12 mm sample picture (mm). */
const THUMB_CARVE_SIZE = 4;

/** The tatami's carvings as entries (Filum's names, in this module's catalogue). */
export function carvingEntries(st?: StitchParams): Entry[] {
  // NOVAstitch (module q, data, Architect): which ones, from the base presets
  return baseCarvings().map((c) => ({ id: carveId(c), name: t(`n.carve.${c}`), patch: carvePatch(c, st), thumb: { ...carvePatch(c), [CARVE_SIZE_KEY]: THUMB_CARVE_SIZE } }));
}

// NOVAstitch (module q, data, Architect): the program's names are texts of the catalogue, as the carvings'; the person's are in their file (rev 2365)
/** The list's entries: «Normale» first, then the library's. */
export function entriesFor(kind: VarietyKind, lang: "it" | "en"): Entry[] {
  return [{ id: NORMAL_ID, name: t("n.normal"), patch: varietyPatch(kind, null) }, ...varietyList(kind).map((v) => ({ id: v.id, name: v.user ? v.name[lang] : t(`n.variety.${v.id}`), patch: varietyPatch(kind, v) }))];
}

function Item({ e, kind, used, set }: { e: Entry; kind: VarietyKind; used: string | null; set: (p: Patch) => void }) {
  return (
    <button
      type="button"
      role="option"
      aria-selected={used === e.id}
      className={`btn sm${used === e.id ? "" : " ghost"}`}
      data-nova-anchor="n.item"
      title={e.id === NORMAL_ID ? t("n.normal.title") : e.name}
      onClick={() => set(e.patch)}
      style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2, height: "auto", padding: 4, outline: used === e.id ? "2px solid var(--accent)" : undefined }}
    >
      <Thumb id={e.id} kind={kind} patch={e.thumb ?? e.patch} />
      <span>{e.name}</span>
    </button>
  );
}

export function VarietyList({ kind, st, set, own }: { kind: VarietyKind; st: StitchParams; set: (p: Patch) => void; own?: boolean }) {
  const lang = useLanguage();
  useSyncExternalStore(onVarietyList, varietyVersion, varietyVersion);
  useEffect(() => {
    // a file added to the user's folder becomes an entry
    void reloadVarieties();
  }, []);
  const used = varietyInUse(st, kind);
  return (
    <div data-nova-anchor="n.list" role="listbox" aria-label={t("n.title")} style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
      {entriesFor(kind, lang).map((e) => (
        <Item key={e.id} e={e} kind={kind} used={used} set={set} />
      ))}
      {kind === "tatami" && (
        <>
          <span className="hint" data-nova-anchor="n.carve" title={t("n.carve.title")} style={{ width: "100%" }}>
            {t("n.carve")}
          </span>
          {carvingEntries(st).map((e) => (
            <Item key={e.id} e={e} kind={kind} used={used} set={set} />
          ))}
        </>
      )}
      {used === null && !own && !randomOn(st, kind) && <p className="hint">{t("n.custom")}</p>}
      {isDesktop() && (
        <span style={{ display: "flex", gap: 4, flexWrap: "wrap", width: "100%" }}>
          <button type="button" className="btn sm ghost" data-nova-anchor="n.folder.open" title={t("n.folder.open.title")} onClick={() => void openUserFolder().catch((e) => console.error("nova: varieties folder", e))}>
            {t("n.folder.open")}
          </button>
          <button type="button" className="btn sm ghost" data-nova-anchor="n.folder.reload" title={t("n.folder.reload.title")} onClick={() => void reloadVarieties()}>
            {t("n.folder.reload")}
          </button>
        </span>
      )}
    </div>
  );
}

function Range({ value, onChange, min, max, step, digits }: { value: [number, number]; onChange: (v: [number, number]) => void; min: number; max: number; step: number; digits: number }) {
  return (
    <span style={{ display: "flex", gap: 4, alignItems: "center" }}>
      <span className="hint">{t("n.random.min")}</span>
      <Num value={value[0]} step={step} digits={digits} min={min} max={max} onChange={(v) => onChange([v, Math.max(v, value[1])])} />
      <span className="hint">{t("n.random.max")}</span>
      <Num value={value[1]} step={step} digits={digits} min={min} max={max} onChange={(v) => onChange([Math.min(v, value[0]), v])} />
    </span>
  );
}

export function VarietyFields({ o, targets }: StitchSectionProps) {
  const st = o.stitch;
  if (st.type === "satin" && st.foam)
    return (
      <p className="hint" data-nova-anchor="n.foam">
        {t("n.foam")}
      </p>
    );
  const kind = kindOf(st);
  if (!kind) return null;
  const set = (patch: Patch) => runCommand(SET_COMMAND, { ids: targets, patch });
  const s = st as unknown as Record<string, unknown>;
  const [lk, ok] = RANGE_KEYS[kind];
  const lengths = (s[lk] as [number, number] | undefined) ?? RANDOM_LENGTHS;
  const offsets = (s[ok] as [number, number] | undefined) ?? RANDOM_OFFSETS;
  const seed = (s[SEED_KEY[kind]] as number | undefined) ?? 1;
  const random = randomOn(st, kind);
  // a carving decides the needle points: «Casuale» would do nothing, its size is what counts
  const carving = kind === "tatami" ? carvingOf(st) : null;
  return (
    <div>
      <Row label={t("n.title")} title={t("n.title.title")}>
        <span />
      </Row>
      {/* NOVAstitch (module q, data, Architect): the person's varieties, presets, and «Create variety» */}
      <VarietyList kind={kind} st={st} set={set} own={isMyVariety(o)} />
      <MyVarieties o={o} targets={targets} />
      {carving && (
        <Row label={t("n.carve.size")} title={t("n.carve.size.title")}>
          <span data-nova-anchor="n.carve.size">
            <Num value={(s[CARVE_SIZE_KEY] as number | undefined) ?? CARVE_SIZE.default} unit="mm" step={CARVE_SIZE.step} min={CARVE_SIZE.min} max={CARVE_SIZE.max} onChange={(v) => set({ [CARVE_SIZE_KEY]: v })} />
          </span>
        </Row>
      )}
      {!carving && (
        <Row label={t("n.random")} title={t("n.random.title")}>
          <span data-nova-anchor="n.random">
            <Toggle on={random} onChange={(v) => set(randomPatch(kind, v, lengths, offsets))} title={t("n.random.title")} />
          </span>
        </Row>
      )}
      {random && !carving && (
        <>
          <Row label={t("n.random.length")}>
            <span data-nova-anchor="n.random.length">
              <Range value={lengths} min={0.5} max={12} step={0.1} digits={1} onChange={(v) => set({ [lk]: v })} />
            </span>
          </Row>
          <Row label={t("n.random.offset")} title={t("n.random.offset.title")}>
            <span data-nova-anchor="n.random.offset">
              <Range value={offsets} min={0} max={1} step={0.05} digits={2} onChange={(v) => set({ [ok]: v })} />
            </span>
          </Row>
          <Row label={t("n.seed")}>
            <span style={{ display: "flex", gap: 4, alignItems: "center" }}>
              <Num value={seed} step={1} digits={0} min={1} max={9973} onChange={(v) => set({ [SEED_KEY[kind]]: v })} />
              <button type="button" className="btn sm" data-nova-anchor="n.seed.new" title={t("n.seed.new.title")} onClick={() => set({ [SEED_KEY[kind]]: nextSeed(seed) })}>
                {t("n.seed.new")}
              </button>
            </span>
          </Row>
        </>
      )}
      {kind === "satin" && (
        <Row label={t("n.bisatin")} title={t("n.bisatin.title")}>
          <span data-nova-anchor="n.bisatin">
            <Toggle on={!!s[BISATIN_KEY]} onChange={(v) => set(bisatinPatch(v))} title={t("n.bisatin.title")} />
          </span>
        </Row>
      )}
    </div>
  );
}
