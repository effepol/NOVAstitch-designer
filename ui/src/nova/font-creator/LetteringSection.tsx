// Module k: the lettering «a rami» in a lettering's properties, after Stitches (module 0's slot
// "lettering", 06/12). Embroidery fonts only: where each letter starts and ends (the font's, near to
// or away from the letters beside), what the machine does between letters, and the starts and ends
// moved by hand (module b's markers on the canvas) put back all at once. Every change is an edit of
// the lettering (updateText with the new nova): one undo step, the letters sewn again by the text pass.

import { t, useLanguage } from "../core/i18n";
import { Row, Section } from "../../components/ui";
import { updateText } from "../../lib/textOps";
import type { TextNova } from "../../lib/text";
import type { SlotProps } from "../core/slots";
import type { EndsRule, LetterLink, LetteringNova } from "./lettering";

const RULES: EndsRule[] = ["font", "near", "far"];
const LINKS: LetterLink[] = ["trim", "jump", "join"];

/** The new nova: the change on top of the lettering's, unset fields left out. */
export function novaWith(nova: LetteringNova | undefined, change: Partial<LetteringNova>): TextNova {
  const out: Record<string, unknown> = { ...nova, ...change };
  for (const k of Object.keys(out)) if (out[k] === undefined) delete out[k];
  return out as TextNova;
}

export function LetteringSection({ group, spec, embroidery }: SlotProps["lettering"]) {
  useLanguage();
  if (!embroidery) return null;
  const nova = (spec.nova ?? {}) as LetteringNova;
  const manual = Object.keys(nova.manual ?? {}).length;
  const set = (change: Partial<LetteringNova>) => void updateText(group, { nova: novaWith(nova, change) });
  return (
    <Section title={t("k.rami.title")}>
      <Row label={t("k.rami.ends")} title={t("k.rami.endsTip")}>
        <select className="select" data-nova="k" style={{ width: "100%" }} value={nova.ends ?? "font"} onChange={(e) => set({ ends: e.target.value === "font" ? undefined : (e.target.value as EndsRule) })}>
          {RULES.map((r) => (
            <option key={r} value={r}>
              {t(`k.rami.${r}`)}
            </option>
          ))}
        </select>
      </Row>
      <Row label={t("k.rami.link")} title={t("k.rami.linkTip")}>
        <select className="select" data-nova="k" style={{ width: "100%" }} value={nova.link ?? ""} onChange={(e) => set({ link: (e.target.value || undefined) as LetterLink | undefined })}>
          <option value="">{t("k.rami.linkAuto")}</option>
          {LINKS.map((l) => (
            <option key={l} value={l}>
              {t(`k.rami.${l}`)}
            </option>
          ))}
        </select>
      </Row>
      {manual > 0 && (
        <Row label={t("k.rami.manual", { n: manual })}>
          <button className="btn" data-nova="k" title={t("k.rami.resetTip")} onClick={() => set({ manual: undefined })}>
            {t("k.rami.reset")}
          </button>
        </Row>
      )}
    </Section>
  );
}
