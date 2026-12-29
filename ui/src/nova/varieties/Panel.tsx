// Module n: the «Varietà» fields in Filum's tatami and satin sections (module 0's
// hook registerStitchFields): the variety in use and the window to choose one
// (module q); «Casuale» with its ranges and seed; «Bisatin» in the satin. Every
// choice is one undo step (runCommand) and is recorded in nova.edited. Not on a
// satin over foam (n.11).

import { Num, Row, Toggle } from "../../components/ui";
import { runFromPanel } from "../core/commands";
import { t } from "../core/i18n";
import type { StitchSectionProps } from "../core/stitchTypes";
import { VarietyChoice } from "../variety-window/Choice";
import { SET_COMMAND } from "./entries";
import { BISATIN_KEY, CARVE_SIZE, CARVE_SIZE_KEY, RANDOM_LENGTHS, RANDOM_OFFSETS, RANGE_KEYS, SEED_KEY, bisatinPatch, carvingOf, kindOf, nextSeed, randomOn, randomPatch, type Patch } from "./varieties";

export { SET_COMMAND, carvingEntries, entriesFor } from "./entries";
export { ThumbView } from "./ThumbView";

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

// NOVAstitch (module q, data, Architect, rev 2791): a lettering has no «Bisatin»: a column so sewn ends where it starts, and the
// way to the next one, chosen for the other end, would be left in sight
export function VarietyFields({ o, targets, lettering }: StitchSectionProps & { lettering?: boolean }) {
  const st = o.stitch;
  if (st.type === "satin" && st.foam)
    return (
      <p className="hint" data-nova-anchor="n.foam">
        {t("n.foam")}
      </p>
    );
  const kind = kindOf(st);
  if (!kind) return null;
  const set = (patch: Patch) => runFromPanel(SET_COMMAND, { ids: targets, patch });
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
      {/* NOVAstitch (module q, 23/12, Architect, B25): the list is a window now; here the one in use, «Choose…» and the last used */}
      <VarietyChoice o={o} targets={targets} />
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
      {kind === "satin" && !lettering && (
        <Row label={t("n.bisatin")} title={t("n.bisatin.title")}>
          <span data-nova-anchor="n.bisatin">
            <Toggle on={!!s[BISATIN_KEY]} onChange={(v) => set(bisatinPatch(v))} title={t("n.bisatin.title")} />
          </span>
        </Row>
      )}
    </div>
  );
}
