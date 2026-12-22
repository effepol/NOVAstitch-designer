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
  /** NOVAstitch: a composite key out of the catalogue whose text counts only on the screens listed (rev 2303). */
  solo_schermate?: boolean;
  motivo: string;
  contratto: string;
}
export declare function withoutRemoved(ref: Record<string, string[]>, tolte: Tolta[] | undefined, origine: Record<string, { testo: string }>): Record<string, string[]>;
export declare function lostKeys(origine: Record<string, unknown>, catalogo: Record<string, string>, tolte: Tolta[] | undefined): string[];
export declare function screenDiff(a: string[], b: string[]): string[];
export declare function tabNumbers(tabs: { mark: string | null; label: string }[], tolte: Tolta[] | undefined): (number | null)[];
/** Uno strumento di Filum sostituito dallo strumento di un modulo (NOVAstitch, «Dividi e dirigi», 05/12). */
export interface Sostituito {
  strumento: string;
  tasto: string;
  /** Le schermate dove c'era la lettera del tasto dello strumento di Filum. */
  schermate_tasto: string[];
  /** Le voci di menu di Filum tolte: il menu e la chiave della voce di Filum che le seguiva. */
  menu: { menu: string; prima: string }[];
  motivo: string;
  contratto: string;
}
export declare function withoutReplaced(ref: Record<string, string[]>, sostituiti: Sostituito[] | undefined, replaced: Record<string, string> | undefined): Record<string, string[]>;
/** NOVAstitch (module m, rev 2336): the kept places of Filum menu items taken away ({ chiave, menu, prima }). */
export declare function removedMenuGaps(tolte: { chiave?: string; menu?: string; prima?: string }[] | undefined, menuId: string): string[];
export declare function menuGaps(sostituiti: Sostituito[] | undefined, replaced: Record<string, string> | undefined, menuId: string): string[];
