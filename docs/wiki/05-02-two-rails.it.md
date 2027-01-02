# 5.2 Satin a due binari

Lo strumento **Satin a due binari** (`W`) disegna una colonna satin dai suoi due bordi, i **binari**. Clicchi un punto sul primo binario, poi il punto di fronte sul secondo, e così via, alternando: ogni coppia di punti attraversa la colonna. Serve per le colonne che cambiano larghezza e per le forme che vuoi controllare punto per punto.

Il risultato è una normale colonna satin a due binari: le sue impostazioni sono spiegate in [4.4](04-04-satin.it.md).

## Aprire lo strumento

- Tasto `W`;
- il pulsante nella barra degli strumenti, dopo **Colonna satin**. Il suo suggerimento dice: «Satin a due binari: clic sinistro = punto dritto, clic destro = punto curvo, alternando binario 1 e binario 2; Invio crea, Esc annulla (W)».

## Passo per passo

1. Premi `W`. In basso sulla tela il programma scrive: «Satin a due binari · clic sinistro punto dritto, clic destro punto curvo · binario 1, poi binario 2».
2. Clicca il primo punto del **binario 1** (blu).
3. Clicca il punto di fronte, sul **binario 2** (arancione). Una linea grigia tratteggiata unisce i due punti della coppia.
4. Continua: un punto sul binario 1, uno sul binario 2. La scritta in basso dice su quale binario va il punto successivo («punto del binario 1», «punto del binario 2»).
   - **clic sinistro**: punto dritto (d'angolo);
   - **clic destro**: punto curvo: il binario passa morbido per quel punto.
5. Dopo almeno due coppie la scritta dice «Invio crea il satin». Premi `Invio`.

Il satin nuovo si chiama «Satin 1» (poi «Satin 2»…), ha il filo attivo ed è selezionato.

## Tasti

| Azione | Come |
|---|---|
| Punto dritto | Clic sinistro |
| Punto curvo | Clic destro |
| Togliere l'ultimo punto | `Backspace` |
| Creare il satin | `Invio` (servono almeno due coppie) |
| Annullare tutti i punti | `Esc` |
| Tornare a **Seleziona** | `Esc` quando non ci sono punti |

Lo strumento non ha opzioni nella barra contestuale. Il satin nuovo ha le impostazioni iniziali dei satin; la **Direzione dei binari** è **Come disegnato**, perché le coppie le hai fatte tu ([4.4](04-04-satin.it.md)).

## I messaggi

- «Servono almeno due coppie di punti: continua a cliccare, un punto per binario.» — hai premuto `Invio` con meno di due coppie: i punti restano, continua.
- «Numero di click dispari: l'ultimo punto non ha la sua coppia ed è stato scartato.» — l'ultimo punto era sul binario 1 da solo: il satin è fatto senza di lui.

## Dopo

- Le curve dei punti curvi sono calcolate dai punti vicini. Per ritoccarle usa **Modifica nodi** ([3.4](03-04-nodes.it.md)). Su un satin a due binari, **Modifica nodi** aggiunge e toglie i punti a coppie, su tutti e due i binari.
- La direzione dei punti si guida con **Direzioni** ([4.8](04-08-direction.it.md)); gli angoli vivi con i pulsanti degli angoli ([5.4](05-04-corners.it.md)).

## Esempio: una virgola

![La virgola in vista punti e cucita](images/05-02-esempio-virgola.it.png)

1. Premi `W`.
2. Clic sinistro sulla testa della virgola, a sinistra; clic sinistro di fronte, a destra: la prima coppia.
3. Più in basso, clic destro sul bordo sinistro e clic destro sul bordo destro, un po' più vicini tra loro: la colonna si stringe e curva.
4. In fondo, clic sinistro e clic sinistro quasi sullo stesso punto: la coda.
5. Premi `Invio`.
6. Premi `2` per la vista punti e controlla la colonna.

## Errori tipici

- **«Premo Invio e il satin non viene».** Servono almeno due coppie di punti: continua a cliccare, un punto per binario.
- **«L'ultimo punto è sparito».** Era un punto del binario 1 senza la sua coppia: il programma lo scarta.
- **«Il clic destro apre il menu».** Lo strumento attivo non è **Satin a due binari**: premi `W`.
- **«Esc mi ha fatto perdere tutti i punti».** `Esc` annulla il satin che stai disegnando; per togliere un punto solo usa `Backspace`.
