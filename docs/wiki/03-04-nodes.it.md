# 3.4 Modifica nodi e Taglierina

Lo strumento **Modifica nodi** (`A`) cambia la forma di un tracciato punto per punto: sposta i punti e le maniglie, ne aggiunge e ne toglie, rende gli angoli vivi o morbidi. La **Taglierina** (`C`) divide una linea in due o taglia un riempimento.

## Modifica nodi

### Aprire lo strumento

- Tasto `A`, il pulsante nella barra degli strumenti, oppure **Strumenti ▸ Modifica nodi**.
- Oppure, con lo strumento **Seleziona**, fai doppio clic su un oggetto.

Lo strumento lavora sugli oggetti selezionati: i loro punti compaiono sul tracciato. Clicca un altro oggetto per lavorare sui suoi punti; `Maiusc`+clic lo aggiunge. I punti degli oggetti bloccati non si prendono.

### Selezionare i punti

| Azione | Come |
|---|---|
| Selezionare un punto | Clic sul punto |
| Aggiungere o togliere un punto | `Maiusc`+clic |
| Selezionare a riquadro | Trascina su una zona vuota. `Maiusc`+trascina aggiunge, `Alt`+trascina toglie |
| Selezionare tutti i punti | `Ctrl+A` |
| Togliere la selezione dei punti | `Esc` (un secondo `Esc` torna a **Seleziona**) |

### Spostare punti e maniglie

| Azione | Come |
|---|---|
| Spostare i punti selezionati | Trascinali, con le loro maniglie |
| Spostare solo in orizzontale o in verticale | `Maiusc`+trascina |
| Spostare senza agganciarsi agli altri punti | `Ctrl`+trascina |
| Spostare di poco | Frecce: 0,1 mm; con `Maiusc`: 1 mm |
| Cambiare una curva | Trascina una maniglia. Se le due maniglie sono allineate, l'altra ruota insieme |
| Spezzare le maniglie | `Alt`+trascina una maniglia: si muove solo quella |
| Piegare un tratto | Trascina il tratto tra due punti: i due punti restano fermi |

Il passo delle frecce per i punti si cambia in **Modifica ▸ Preferenze…**, pagina **Modifica**, sezione **Tasti freccia**, riga **Punti**.

### Aggiungere ed eliminare punti

| Azione | Come |
|---|---|
| Aggiungere un punto | Clic su un tratto: il punto nasce lì, senza cambiare la forma |
| Eliminare un punto | `Alt`+clic sul punto |
| Eliminare i punti selezionati mantenendo la forma | `Canc` o `Backspace`: il programma riadatta la curva |
| Eliminare i punti selezionati e basta | `Maiusc+Canc` |
| Angolo ↔ morbido | Doppio clic sul punto |

Un tracciato ha bisogno di almeno due punti: se ne restano meno, il tracciato viene tolto.

### La barra contestuale dei punti

Con dei punti selezionati, la barra contestuale mostra «N punti» e questi comandi:

| Comando | Tasto | Cosa fa |
|---|---|---|
| **Angolo** | `Maiusc+C` | Punto d'angolo, senza maniglie |
| **Morbido** | `Maiusc+S` | Maniglie allineate |
| **Simmetrico** | `Maiusc+Y` | Maniglie allineate e di uguale lunghezza |
| **Segmenti dritti** | `Maiusc+L` | Tratti dritti tra i punti selezionati |
| **Segmenti curvi** | `Maiusc+U` | Tratti curvi tra i punti selezionati |
| **Spezza** | `Maiusc+B` | Spezza il tracciato nei punti selezionati. Un tracciato chiuso si apre lì; un tracciato aperto si divide in pezzi che restano nello stesso oggetto |
| **Unisci** | `Maiusc+J` | Unisce due estremità selezionate: dello stesso tracciato (lo chiude) o di due tracciati (ne fa uno). Se le estremità non coincidono, aggiunge un tratto dritto |
| Chiudi / apri | — | Chiude il tracciato, o lo apre nel punto selezionato |
| Allinea in orizzontale, Allinea in verticale | — | Mette due o più punti sulla stessa riga o sulla stessa colonna |
| Elimina | `Canc` | Elimina mantenendo la forma (`Maiusc+Canc`: elimina e basta) |

Con un solo punto selezionato, **Segmenti dritti** e **Segmenti curvi** cambiano i due tratti ai suoi lati.

### Arrotondare un angolo

Accanto a ogni angolo del tracciato c'è un piccolo comando d'angolo (si vede quando gli oggetti selezionati sono al massimo 12).

- **Trascina** il comando: arrotondi quell'angolo; l'etichetta mostra il raggio in mm.
- `Maiusc`+trascina: arrotondi tutti gli angoli.
- `Alt`+clic sul comando: cambia lo stile dell'angolo: arrotondato, rovesciato, smussato.

Per arrotondare con una misura precisa usa **Tracciato ▸ Effetti ▸ Arrotonda gli angoli…** ([3.6](03-06-path.it.md)).

### Il menu Tracciato ▸ Nodi

Questi comandi lavorano sugli **oggetti** selezionati interi, non sui punti:

| Voce | Tasto | Cosa fa |
|---|---|---|
| **Rendi appuntiti tutti gli angoli** | — | Toglie tutte le maniglie: ogni punto diventa un angolo vivo, ogni tratto dritto |
| **Punti nella media** | `Ctrl+Alt+J` | Sposta i punti selezionati sul loro punto medio. Funziona solo con lo strumento nodi e almeno due punti selezionati |
| **Inverti la direzione del tracciato** | — | Scambia inizio e fine del tracciato: l'ago lo percorre al contrario |

Le scritte non cambiano con questi comandi.

## Taglierina

1. Scegli la **Taglierina**: tasto `C`, il pulsante nella barra degli strumenti, oppure **Strumenti ▸ Taglierina**.
2. Poi:
   - **dividere una linea**: avvicinati a una linea (punto dritto, punto manuale o satin a linea centrale) finché compare il punto di taglio e «Clicca per tagliare qui»; clicca;
   - **tagliare un riempimento**: trascina attraverso il riempimento.

Non serve selezionare prima l'oggetto.

| Su | Risultato |
|---|---|
| Una linea aperta | Due oggetti, con il nome dell'originale più «a» e «b» («Diviso in due oggetti») |
| Una linea chiusa | Resta un oggetto, aperto nel punto cliccato |
| Un riempimento | Due riempimenti, tagliati lungo la retta che hai tracciato (prolungata oltre i tuoi estremi) |

Il taglio a trascinamento taglia **tutti** i riempimenti visibili e non bloccati che la linea attraversa, non solo quelli selezionati. I bordi tagliati diventano tratti dritti: le curve dei due pezzi perdono le maniglie.

## Esempio: un cuore da un cerchio

![Prima il cerchio coi suoi quattro punti, dopo il cuore](images/03-04-esempio-cuore.it.png)

1. Premi `E` e, con `Maiusc`, disegna un cerchio.
2. Premi `A`: compaiono i quattro punti del cerchio (in alto, in basso, a destra, a sinistra).
3. Clicca il punto in basso e premi `Maiusc+C`: diventa un angolo, la punta del cuore. Trascinalo un po' più in basso.
4. Clicca il punto in alto, premi `Maiusc+C` e trascinalo un po' in basso: la rientranza del cuore.
5. Trascina le maniglie dei punti laterali verso l'alto per gonfiare i due lobi.

## Errori tipici

- **«Non vedo i punti».** L'oggetto non è selezionato, oppure è bloccato.
- **«Ho eliminato un punto e la forma è cambiata poco».** `Canc` riadatta la curva per mantenere la forma: usa `Maiusc+Canc` per togliere il punto e basta.
- **«Spezza non ha creato due oggetti».** **Spezza** divide il tracciato dentro lo stesso oggetto. Per farne oggetti separati usa poi **Tracciato ▸ Tracciato composto ▸ Separa** ([3.6](03-06-path.it.md)), oppure la Taglierina.
- **«Punti nella media è grigio».** Serve lo strumento nodi con almeno due punti selezionati.
- **«La Taglierina ha tagliato anche un altro riempimento».** Il taglio trascinando attraversa tutti i riempimenti sulla sua retta: nascondi o blocca quelli da non toccare.
