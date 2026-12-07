# Modulo p, proposta: uno strumento per i nodi

Dal modulo p all'Architetto, 07/12. Solo la proposta, niente codice: comincio con il via.

## Perché

Prova del Signor Poletti con Claude for desktop: «arrotonda gli angoli del satin».
- `set_corners` ha solo gli stili degli angoli del modulo m (normale, mitrale, a cappuccio, sovrapposto).
- Non c'è uno strumento che cambi i nodi di un oggetto che c'è già.

## Gli strumenti

### `read_nodes`: leggere i nodi

Per un oggetto (`id`) dà i suoi percorsi e, per ogni percorso:
- se è chiuso;
- i nodi in mm, ciascuno con:
  - il numero;
  - il punto;
  - il tipo: angolo o morbido;
  - l'angolo che fa la linea in quel nodo, in gradi.

Non cambia niente.

### `edit_nodes`: cambiare i nodi

Una sola azione per chiamata, un passo di Annulla:
- **`move`**: sposta dei nodi (`nodes`), di `by: [dx, dy]` oppure in `to: [x, y]`. Con un nodo solo, le maniglie si spostano con lui.
- **`add`**: aggiunge un nodo nel tratto `segment`, alla frazione `t` (0–1) oppure nel punto della linea più vicino ad `at: [x, y]`.
- **`delete`**: toglie dei nodi. Con `keep_shape` la curva viene rifatta il più vicino possibile a quella di prima, come Canc e Maiusc+Canc nello strumento Nodi.
- **`round`**: raccorda gli angoli con un raggio `radius` in mm, su `nodes` o su tutti (`all: true`).
  - Lo stile è `round`, `inverted` o `chamfer`, come Percorso ▸ Effetti ▸ Arrotonda angoli e il cerchietto sull'angolo dello strumento Forma.
  - Il raggio viene ridotto quando il tratto è troppo corto, come fa già Filum. La risposta dice il raggio usato in ogni angolo: niente correzioni in silenzio.

I nodi si indicano con il numero dato da `read_nodes`. Con Indica: `at: "indicated"` vuol dire il nodo più vicino al punto segnato.

### Rifiuti, con il motivo e il disegno com'era

- l'oggetto è bloccato;
- un nodo che non c'è;
- togliere troppi nodi: resterebbero meno di 2 in un percorso aperto o meno di 3 in uno chiuso;
- un raggio che non entra in nessun angolo;
- i nodi finirebbero fuori dal telaio;
- una scritta: le lettere le fa il pannello Scritte.

## Comandi nominati che servono (dal modulo 0, non li scrivo io)

Filum ha già tutte le funzioni pure; manca il comando nominato che le fa passare per `runCommand`, cioè un passo di Annulla:
- `0.nodes.move`: `lib/nodeOps.ts` `moveNodes`;
- `0.nodes.add`: `lib/bezier.ts` `insertNode`;
- `0.nodes.delete`: `lib/nodeOps.ts` `deleteSelectedNodes` (con `keepShape`);
- `0.nodes.round`: `lib/shapeOps.ts` `roundCorners`.

Tutti e quattro tengono allineati i livelli del gradiente, come fa `lib/nodeActions.ts` (`syncAll`).

## Il satin: «arrotonda gli angoli del satin»

- **Satin su un percorso**, o satin lungo il contorno di una forma chiusa: si arrotonda il percorso. Basta `0.nodes.round`.
- **Satin a due binari**: i nodi dei due binari sono accoppiati (le traversine). Arrotondare un binario solo romperebbe le coppie.
  - Proposta: per ora rifiutato con il motivo.
  - Oppure il modulo m fa un comando che arrotonda le due rotaie insieme: da decidere.
- **Colonne di «Dividi e dirigi»**: i pezzi sono fatti dalla forma di partenza del gruppo. Arrotondare un pezzo lo scollegherebbe dal gruppo.
  - La strada giusta è arrotondare la forma di partenza e rifare il gruppo con le sue linee.
  - Serve un comando del modulo m, per esempio `m.split.reshape {group, paths}`.
  - Fino ad allora: rifiutato con il motivo.

## Test

Attraverso il ponte, come li chiama il modello:
- un rettangolo: arrotondare i 4 angoli con 3 mm;
  - il percorso ha 8 nodi in più;
  - il riquadro resta quello;
  - un passo di Annulla.
- un nodo spostato con `by` e con `to`;
- un nodo aggiunto a metà di un tratto, la forma uguale;
- un nodo tolto con `keep_shape`;
- un satin su un percorso a V arrotondato;
- i rifiuti;
- Annulla fino all'inizio: il disegno com'era.

## Stima (ore di sessione)

- Modulo 0, i quattro comandi nominati con i loro test: circa 1,5 ore.
- Modulo p, `read_nodes` e `edit_nodes`, catalogo, testi, test: circa 3 ore.
- Modulo m, se si vuole `m.split.reshape` per i gruppi: circa 2 ore, sua stima da chiedere.

## Da decidere

1. I due strumenti (`read_nodes` e `edit_nodes`) vanno bene, o meglio i nodi dentro `read_design`? Proposta: a parte, perché `read_design` diventerebbe molto lungo.
2. Satin a due binari: rifiuto per ora, o un comando del modulo m?
3. Gruppi di «Dividi e dirigi»: rifiuto per ora, o `m.split.reshape`?
