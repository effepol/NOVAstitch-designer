// Module q (B56): the fingerprint of a letter in a font file (NSD standard, SPEC §16): the SHA-256 of
// { objects, start, end } as RFC 8785 writes it (keys in order, numbers and texts as ECMAScript does).
// No rounding here: the numbers are the ones written in the file. (preset-files/identity.ts canonical()
// rounds: it compares presets, it is not a fingerprint.)

import type { FontLetter } from "./types";

/** RFC 8785 of a JSON value; a key with no value is not written. */
export function jcs(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(jcs).join(",")}]`;
  if (typeof v === "object" && v !== null)
    return `{${Object.keys(v)
      .filter((k) => (v as Record<string, unknown>)[k] !== undefined)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${jcs((v as Record<string, unknown>)[k])}`)
      .join(",")}}`;
  if (typeof v === "number" && !Number.isFinite(v)) throw new Error("not a JSON number");
  return JSON.stringify(v);
}

/** The letter's fingerprint, as `route.for` holds it. */
export async function letterFingerprint(g: Pick<FontLetter, "objects" | "start" | "end">): Promise<string> {
  const bytes = new TextEncoder().encode(jcs({ objects: g.objects, start: g.start, end: g.end }));
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  return `sha256:${[...hash].map((b) => b.toString(16).padStart(2, "0")).join("")}`;
}
