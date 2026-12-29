// Module q (preset files): what a file holds is said by `content` and nothing
// else (SPEC §15). A file of presets, or of something this program does not
// know, is not a design: the project reader (module a) refuses it, saying what
// it is, before looking at anything else in it.

import { t } from "../core/i18n";
import { isObj, type Data } from "./types";
import "./texts";

/** What a document says it holds: "design" when it says nothing. */
export const contentOf = (doc: unknown): string => (isObj(doc) && doc.content !== undefined ? String(doc.content) : "design");

/** What to say when a preset file is opened as a design: that it holds presets, and which. */
export function presetFileNotice(file: string, doc: Data): string {
  const types = Array.isArray(doc.presets) ? [...new Set(doc.presets.map((p: unknown) => (isObj(p) ? String(p.type) : "")).filter(Boolean))] : [];
  const names = types.map((x) => {
    const k = `q.type.${x}`;
    const s = t(k);
    return s === k ? x : s;
  });
  return names.length ? t("q.read.asDesign", { name: file, types: names.join(", ") }) : t("q.read.asDesignEmpty", { name: file });
}

/** The file is not a design; its message is for the person. */
export class NotADesignError extends Error {
  constructor(
    readonly fileName: string,
    readonly content: string,
    message: string,
  ) {
    super(message);
    this.name = "NotADesignError";
  }
}

/** Refuses a document that says it holds something else than a design. */
export function refuseOther(file: string, doc: Data): void {
  const content = contentOf(doc);
  if (content !== "design") throw new NotADesignError(file, content, content === "presets" ? presetFileNotice(file, doc) : content === "font" ? t("q.read.font", { name: file }) : t("q.read.content", { name: file, content }));
}
