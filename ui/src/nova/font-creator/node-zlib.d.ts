// The Node API the tests' fonts use (ourFonts.ts: the Ink/Stitch folder of Terminale, its glyph file packed), module w.

declare module "node:zlib" {
  export function gunzipSync(data: Uint8Array): Uint8Array;
}
