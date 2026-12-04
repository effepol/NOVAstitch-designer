# 6.3 3D a strati

Il **3D a strati** fa una colonna in rilievo senza schiuma: strati interni crescenti cuciti uno sull'altro, poi lo strato finale che li avvolge. Dalla colonna il programma fa da solo gli strati interni.

## Come si fa

Seleziona l'oggetto e, nel pannello **Proprietà**, **Opzioni del punto**, clicca la scheda **3D a strati**, accanto alle schede del satin (nel gruppo **Linea**; sulle forme chiuse nel gruppo **Contorno**). Un satin tiene i suoi valori (senza la schiuma); ogni altro oggetto parte dai valori iniziali del satin, quindi da una colonna larga 3 mm.

Come per il satin, la colonna può essere **una linea sola**, la linea centrale, con la larghezza scelta nel pannello, o **due binari**, con la larghezza data dalla distanza tra i binari ([4.4](04-04-satin.it.md)).

Le opzioni del 3D a strati prendono il posto di quelle del satin.

## Cosa cuce

Nell'ordine:

1. **l'anima**, lo strato più stretto, sopra un contorno e due strati di sottopunto a zig-zag (andata e ritorno);
2. gli altri strati interni, ognuno più largo di quello prima;
3. **lo strato finale**, la colonna intera, che avvolge tutto.

I bordi sono sfalsati: ogni strato interno è più stretto del successivo di **Restringimento per strato** (metà per lato), così nessun punto cade entro 0,3 mm da un punto dello strato prima. Ogni strato comincia dove è finito quello prima.

## Le opzioni

| Opzione | Cosa fa | All'inizio | Valori |
|---|---|---|---|
| **Larghezza** | La larghezza della colonna. Solo per le colonne di una linea sola | quella del satin (3 mm) | da 1 a 15 mm |
| **Distanza tra i punti** | La distanza tra i punti degli strati: più piccola, più fitta | quella del satin (0,4 mm) | da 0,2 a 1,5 mm |
| **Strati interni** | Quanti strati interni, più quello finale | 2 | da 2 a 4 |
| **Zig-zag dell'anima** | La distanza dello zig-zag di sottopunto dell'anima: più larga = più alto | 3 mm | da 0,5 a 8 mm |
| **Restringimento per strato** | Quanto ogni strato interno è più stretto del successivo, sui due lati. Non va sotto 0,6 mm, per sfalsare i bordi di 0,3 mm | 0,6 mm | da 0,6 a 3 mm |
| **Filo degli strati interni** | Il filo con cui si cuciono gli strati interni | Lo stesso dell'oggetto | i fili del disegno |

## Il filo degli strati interni

All'inizio tutti gli strati si cuciono con il filo dell'oggetto. In **Filo degli strati interni** puoi scegliere un altro filo del disegno: è il filo che metti in macchina per gli strati interni. Allora gli strati interni si cuciono con quel filo, poi c'è un cambio di colore, e lo strato finale si cuce con il filo dell'oggetto. Il programma lo suggerisce per un filo metallico: «poliestere sotto, il metallico solo sopra».

Nella **Scheda di lavoro** (**File ▸ Stampa / PDF…**, `Ctrl+P`) un disegno con il 3D a strati ha il riquadro **3D A STRATI**.

## Le colonne strette

Sotto i 6 mm gli strati non hanno spazio per salire e il rilievo non si vede. Per una colonna più stretta il pannello **Problemi** dice «3D a strati sotto i 6 mm»: allargala o usa un satin normale.

## Esempio: una colonna in rilievo con il filo metallico

1. Disegna una linea con la **Penna** ([3.2](03-02-pen.it.md)) e dalle come filo quello metallico.
2. Nel pannello **Proprietà**, clicca la scheda **3D a strati**.
3. **Larghezza** `8` mm.
4. **Strati interni** `3`.
5. In **Filo degli strati interni** scegli un filo di poliestere del disegno.
6. Premi `2` per la vista punti: prima gli strati interni, poi il cambio di colore, poi lo strato finale.

## Errori tipici

- **«Il pannello Problemi dice: 3D a strati sotto i 6 mm».** La colonna è troppo stretta: allargala o usa un satin normale.
- **«Non vedo l'opzione Larghezza».** La colonna è a due binari: la larghezza è la distanza tra i binari.
- **«Non riesco a mettere 5 strati».** Gli strati interni sono al massimo 4 (e almeno 2).
- **«Il Restringimento per strato non scende sotto 0,6».** Sotto 0,6 mm i bordi degli strati non sarebbero più sfalsati di 0,3 mm.
- **«Nel Filo degli strati interni non trovo il filo che voglio».** L'elenco ha i fili del disegno tranne quello dell'oggetto: aggiungi prima il filo al disegno.
- **«Tra gli strati non c'è il cambio di colore».** **Filo degli strati interni** è **Lo stesso dell'oggetto**.
