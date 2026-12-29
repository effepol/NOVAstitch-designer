// Module k (Font Creator): the characters of a font, one cell each, in groups.
// Decision 4 of the human decision-maker: A–Z, a–z, 0–9, accents on lower case only
// (à è é ì ò ù), signs optional. The order is the grid's. Release 1.0 (06/12): the signs
// also - % # £ (still optional; no accented capitals).

import "./texts";
import { t } from "../core/i18n";

export type GroupId = "upper" | "lower" | "digits" | "accents" | "signs";

export interface CharGroup {
  id: GroupId;
  chars: readonly string[];
  /** An empty cell of an optional group is no warning (test k.16). */
  optional: boolean;
}

const range = (from: string, to: string) => Array.from({ length: to.charCodeAt(0) - from.charCodeAt(0) + 1 }, (_, i) => String.fromCharCode(from.charCodeAt(0) + i));

export const GROUPS: readonly CharGroup[] = [
  { id: "upper", chars: range("A", "Z"), optional: false },
  { id: "lower", chars: range("a", "z"), optional: false },
  { id: "digits", chars: range("0", "9"), optional: false },
  { id: "accents", chars: ["à", "è", "é", "ì", "ò", "ù"], optional: false },
  { id: "signs", chars: [",", ".", ":", ";", "!", "?", "'", '"', "=", "@", "$", "&", "€", "(", ")", "-", "%", "#", "£"], optional: true },
];

/** Every character of the grid, in grid order. */
export const CHARS: readonly string[] = GROUPS.flatMap((g) => g.chars);

/** The group a character belongs to (null: not a character of the grid). */
export const groupOf = (ch: string): CharGroup | null => GROUPS.find((g) => g.chars.includes(ch)) ?? null;

/** The master letters, digitized first (Ink/Stitch's advice, step 9). */
export const MASTER_LETTERS: readonly string[] = ["A", "H", "M", "G", "o", "a", "p"];

/** The group's name in the interface. */
export const groupLabel = (id: GroupId): string => t(`k.group.${id}`);
