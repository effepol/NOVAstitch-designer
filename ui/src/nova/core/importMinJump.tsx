// NOVAstitch (module 0, the human decision-maker rev 1988 point 7, texts approved in rev 1993): an Ink/Stitch file
// whose objects carry a minimum jump (often 3 mm, as Ink/Stitch's fonts) would trim every jump over it,
// not over the design's «trim jumps over». Opening or importing it asks «Align with the design's values?»:
// «Align» drops the minimum jump before the design gets the objects (one step with the import);
// «Keep the file's» (the main button), Esc and × keep the file's values.

import { createRoot } from "react-dom/client";
import { Dialog } from "../../components/ui";
import type { DesignObject } from "../../types";
import { getLanguage, t } from "./i18n";

export interface MinJumpSummary {
  /** How many objects carry a minimum jump. */
  n: number;
  min: number;
  max: number;
}

/** The objects with a minimum jump and its smallest and largest value; null when none has one. */
export function minJumpSummary(objects: readonly DesignObject[]): MinJumpSummary | null {
  const v = objects.map((o) => o.minJump).filter((x): x is number => typeof x === "number" && Number.isFinite(x));
  return v.length ? { n: v.length, min: Math.min(...v), max: Math.max(...v) } : null;
}

/** «Align»: the objects without their minimum jump (they follow the design's Machine section). */
export function alignMinJump(objects: readonly DesignObject[]): DesignObject[] {
  return objects.map((o) => {
    if (o.minJump === undefined) return o;
    const { minJump: _file, ...rest } = o;
    return rest as DesignObject;
  });
}

/** A value in mm with the language's decimal separator, up to two decimals («1,5» / «1.5», «3»). */
const num = (v: number) => v.toLocaleString(getLanguage(), { maximumFractionDigits: 2, useGrouping: false });

/** The question, as approved: one object, one value, or a range. */
export function importJumpText(s: MinJumpSummary): string {
  if (s.n === 1) return t("core.importJump.one", { x: num(s.min) });
  if (s.min === s.max) return t("core.importJump.many", { n: s.n, x: num(s.min) });
  return t("core.importJump.range", { n: s.n, min: num(s.min), max: num(s.max) });
}

type Opener = (text: string, trim: number) => Promise<boolean>;
let opener: Opener | null = null;

/** Tests: answer instead of the window (null: the window again). */
export function setImportJumpOpener(o: Opener | null): void {
  opener = o;
}

export function ImportJumpWindow({ text, trim, onAnswer }: { text: string; trim: number; onAnswer: (align: boolean) => void }) {
  return (
    <Dialog
      title={t("core.importJump.title")}
      nova="core"
      onClose={() => onAnswer(false)}
      footer={
        <>
          <button className="btn" data-nova-anchor="core.importJump.align" onClick={() => onAnswer(true)}>
            {t("core.importJump.align")}
          </button>
          <button className="btn primary" data-nova-anchor="core.importJump.keep" autoFocus onClick={() => onAnswer(false)}>
            {t("core.importJump.keep")}
          </button>
        </>
      }
    >
      <p style={{ margin: 0, maxWidth: 460, lineHeight: 1.45 }}>{text}</p>
      <p className="muted" style={{ margin: "8px 0 0", maxWidth: 460, fontSize: 12 }}>
        {t("core.importJump.note", { trim: num(trim) })}
      </p>
    </Dialog>
  );
}

function openWindow(text: string, trim: number): Promise<boolean> {
  const host = document.createElement("div");
  host.dataset.nova = "core";
  document.body.appendChild(host);
  const root = createRoot(host);
  return new Promise((resolve) => {
    const answer = (align: boolean) => {
      // after the click that closed it has finished
      setTimeout(() => {
        root.unmount();
        host.remove();
      }, 0);
      resolve(align);
    };
    root.render(<ImportJumpWindow text={text} trim={trim} onAnswer={answer} />);
  });
}

/** The imported objects, asked about first when some carry a minimum jump; `trim` is the design's
 *  «trim jumps over» they would follow. Without a window (no document) the file's values stay. */
export async function askImportMinJump(objects: DesignObject[], trim: number): Promise<DesignObject[]> {
  const s = minJumpSummary(objects);
  if (!s) return objects;
  const text = importJumpText(s);
  const align = opener ? await opener(text, trim) : typeof document === "undefined" ? false : await openWindow(text, trim);
  return align ? alignMinJump(objects) : objects;
}
