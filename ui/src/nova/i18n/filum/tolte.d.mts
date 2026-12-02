// Tipi di tolte.mjs per i test in TypeScript.
export interface Tolta {
  chiave: string;
  schermate: string[];
  motivo: string;
  contratto: string;
}
export declare function withoutRemoved(ref: Record<string, string[]>, tolte: Tolta[] | undefined, origine: Record<string, { testo: string }>): Record<string, string[]>;
export declare function lostKeys(origine: Record<string, unknown>, catalogo: Record<string, string>, tolte: Tolta[] | undefined): string[];
export declare function screenDiff(a: string[], b: string[]): string[];
