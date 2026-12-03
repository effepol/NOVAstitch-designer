# 4.2 Punto dritto

Il **punto dritto** cuce una linea punto dopo punto: contorni, dettagli, scritte sottili, linee di trapuntatura. È il punto delle linee disegnate con la **Penna** e con la **Mano libera** ([3.2](03-02-pen.it.md), [3.3](03-03-shapes.it.md)).

## Le schede del punto dritto

Seleziona la linea e, nel pannello **Proprietà**, sezione **Opzioni del punto**, scegli una scheda del gruppo **Linea** (su una forma chiusa: del gruppo **Contorno**):

| Scheda | Cosa cuce |
|---|---|
| **Punto dritto** | Punto dritto singolo — contorni e dettagli |
| **Triplo** | Punto triplo: ogni punto è cucito avanti, indietro e di nuovo avanti — aspetto marcato, cucito a mano |
| **Marcato** | Cinque passate — linea molto marcata |
| **Elastico** | Punti inclinati che si sovrappongono a metà — una linea a cordoncino, cucita a mano |
| **Motivo** | Un piccolo motivo (onda, smerlo, anelli, rombi…) ripetuto lungo la linea |

Nello stesso gruppo ci sono **Ripple**, **Satin**, **Zig-zag**, **Punto S** e **Festone**: il satin e i suoi bordi sono spiegati in [4.4](04-04-satin.it.md).

## Le opzioni

Per **Punto dritto**, **Triplo** e **Marcato**:

| Opzione | Cosa fa | All'inizio | Valori |
|---|---|---|---|
| **Punto** | Tre misure pronte: **Fine** 1,5 mm (curve strette, piccoli dettagli), **Normale** 2,5 mm (lo standard), **Lungo** 3,5 mm (linee dritte, trapuntatura) | — | — |
| **Lunghezza** | La lunghezza del punto; è la stessa che cambiano i tre pulsanti di **Punto** | 2,5 mm | da 0,5 a 6 mm |
| **Tolleranza** | Quanto i punti seguono da vicino le curve: più piccola, più fedele | 0,2 mm | da 0,01 mm |
| **Ripetizioni** | Passate lungo il tracciato: 2 = andata e ritorno | 1 | da 1 a 9 |
| **Ripetizioni del punto triplo** | 0 = singolo, 2 = punto triplo, 4 = cinque passate | 0 | da 0 a 8, a passi di 2 |

Le schede **Triplo** e **Marcato** mettono solo le **Ripetizioni del punto triplo** a 2 e a 4: la lunghezza e le altre opzioni restano.

### Motivo di lunghezze e trama

Questa sezione è chiusa all'inizio; si apre da sola se una delle sue opzioni è in uso.

- **Lunghezze**: più lunghezze del punto usate a turno, separate da spazi: per esempio `2 1` per lungo-corto. Vuoto: vale la **Lunghezza**.
- **Motivo del punto triplo**: per ogni punto, quante volte è ripetuto avanti e indietro, a turno: per esempio `0 1`, dove 1 = triplo. Vuoto: valgono le **Ripetizioni del punto triplo**.
- **Lunghezza casuale**: varia ogni punto fino alla percentuale scelta (all'inizio 10 %, da 1 a 90 %), così non si formano linee o effetto moiré tra file parallele. **Mescola** dà un altro motivo casuale.

### Elastico

**Larghezza della corda**: quanto i punti si inclinano attraverso la linea. All'inizio 0,8 mm, da 0,2 a 3 mm.

### Motivo

- **Motivo**: Onda, Zig-zag, Smerlo, Anelli, Rombi, Croci.
- **Dimensione del motivo**: la lunghezza di un motivo lungo la linea; l'altezza è la metà. All'inizio 4 mm, da 1,5 a 15 mm.

Scegliendo la scheda **Motivo** la lunghezza del punto passa a 1,5 mm.

### Cutwork

La sezione **Cutwork**, sotto le opzioni, divide la linea per direzione per gli aghi da cutwork (le lame che tagliano il tessuto): ogni lama taglia nel suo intervallo di angoli. Non serve per il ricamo normale.

## Esempio: un contorno marcato attorno a un riempimento

1. Disegna con la **Penna** un contorno attorno al riempimento ([3.2](03-02-pen.it.md)).
2. Nel pannello **Proprietà**, clicca la scheda **Triplo**.
3. In **Punto**, clicca **Normale** (2,5 mm).
4. Premi `2` per la vista punti e controlla che il contorno segua bene le curve; se nelle curve strette i punti tagliano, clicca **Fine**.

## Errori tipici

- **«Nelle curve i punti tagliano la linea».** Il punto è troppo lungo: scegli **Fine** o abbassa **Lunghezza**; abbassa anche **Tolleranza**.
- **«La linea si vede poco».** Usa **Triplo** o **Marcato**, oppure un filo più grosso (**Titolo**, [4.1](04-01-properties.it.md)).
- **«Cambio la Lunghezza e non succede niente».** Nel campo **Lunghezze** ci sono dei valori, che hanno la precedenza: svuotalo.
- **«La linea va avanti e indietro ma non volevo».** Le **Ripetizioni** sono più di 1: rimettile a 1.
