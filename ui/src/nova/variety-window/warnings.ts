// Module q: what to know before sewing some of the program's varieties, said in
// the window and in the object's properties (rev 2483). By the end of the
// preset's id; the texts are q.w.warn.<code>.

import { t } from "../core/i18n";
import "./texts";

export type Warning = "stiff" | "dense" | "aligned" | "short" | "large";

export const WARNINGS: Readonly<Record<string, readonly Warning[]>> = {
  fitto: ["stiff"],
  talco: ["dense"],
  coste: ["aligned"],
  tweed: ["short"],
  stuoia: ["short"],
  damasco: ["short"],
  galloni: ["short"],
  vimini: ["short"],
  goffrato: ["short"],
  panama: ["short"],
  finestrato: ["short"],
  "punto-riso-doppio": ["dense"],
  fiamma: ["large"],
  fume: ["short"],
  labirinto: ["short"],
  piramidi: ["short"],
  "favo-doppio": ["short"],
  "punta-di-freccia": ["short"],
  zeta: ["short"],
  giraffa: ["large"],
  pitone: ["short"],
  civetta: ["short"],
  "muro-a-secco": ["large"],
  vette: ["short", "large"],
  dune: ["large"],
  spaccato: ["short"],
  rovere: ["large"],
  listelli: ["short"],
  ghiaccio: ["short"],
  aurora: ["short"],
  fiammata: ["short"],
  circuito: ["short"],
  cordone: ["short"],
  "sopraggitto-a-nodi": ["short"],
  lune: ["large"],
};

/** The warnings of a variety of the program as one line; null: none. */
export const warningOf = (id: string): string | null => (Object.hasOwn(WARNINGS, id) ? WARNINGS[id].map((w) => t(`q.w.warn.${w}`)).join(" ") : null);
