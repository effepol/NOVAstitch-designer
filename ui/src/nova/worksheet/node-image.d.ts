// The Node APIs module l's picture test uses (image.test.ts), beside core's node-tests.d.ts.

declare module "node:crypto" {
  export function createHash(algorithm: "sha256"): { update(data: Uint8Array | string): { digest(encoding: "hex"): string } };
}
declare module "node:zlib" {
  export function deflateSync(data: Uint8Array): Uint8Array;
  export function inflateSync(data: Uint8Array): Uint8Array;
}
