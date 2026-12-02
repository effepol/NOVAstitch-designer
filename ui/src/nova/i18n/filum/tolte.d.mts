// Tipi di tolte.mjs per i test in TypeScript.
export interface Tolta {
  /** Una chiave tolta (con le sue schermate)… */
  chiave?: string;
  schermate?: string[];
  /** …oppure una scheda intera tolta: il suo nome nel riferimento e la scheda di Filum che la seguiva. */
  scheda?: string;
  prima?: string;
  /** Una chiave che Filum usa ancora altrove: resta nel catalogo; la sua scritta manca solo dalle schermate elencate. */
  ancora_usata?: boolean;
  motivo: string;
  contratto: string;
}
export declare function withoutRemoved(ref: Record<string, string[]>, tolte: Tolta[] | undefined, origine: Record<string, { testo: string }>): Record<string, string[]>;
export declare function lostKeys(origine: Record<string, unknown>, catalogo: Record<string, string>, tolte: Tolta[] | undefined): string[];
export declare function screenDiff(a: string[], b: string[]): string[];
export declare function tabNumbers(tabs: { mark: string | null; label: string }[], tolte: Tolta[] | undefined): (number | null)[];
