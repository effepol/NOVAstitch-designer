# 3.3 Mano libera, rettangolo, ellisse

Tre strumenti per disegnare in fretta: la **Mano libera** (`F`) segue il mouse come una matita; il **Rettangolo** (`R`), che fa anche poligoni e stelle, e l'**Ellisse** (`E`) disegnano forme geometriche trascinando.

## Mano libera

### Disegnare

1. Scegli la **Mano libera**: tasto `F`, il pulsante nella barra degli strumenti, oppure **Strumenti ▸ Mano libera**.
2. Premi il tasto sinistro e disegna trascinando. La linea segue il puntatore con un po' di ritardo, come tirata da un filo: così le curve vengono morbide anche se la mano trema.
3. Lascia il tasto: il tratto diventa un tracciato di Bézier pulito, che puoi ritoccare con lo strumento nodi (`A`, [3.4](03-04-nodes.it.md)).

Per **chiudere** il tratto, finiscilo dove l'hai cominciato: il tratto è chiuso se l'ultima parte torna vicino all'inizio (può anche superarlo un poco). I tratti piccolissimi vengono ignorati.

### Le opzioni

Nella barra contestuale, mentre la Mano libera è attiva:

| Opzione | Cosa fa | All'inizio |
|---|---|---|
| **Risultato** | Cosa diventa il tratto: **Punto dritto**, **Triplo** (punto triplo) o **Satin** (una colonna satin lungo il tratto) | Punto dritto |
| **Larghezza della colonna** (il campo in mm) | Solo con **Satin**: la larghezza della colonna, da 0,5 a 12 mm | 3 mm |
| **Ammorbidimento** | Quanto la linea segue il puntatore da lontano: più alto, curve più morbide | 50 % |
| **Angoli** | Le svolte più strette di così restano angoli, le altre diventano curve | 65° |
| **Linee** | Se acceso, i tratti dritti diventano linee dritte | acceso |
| **Anelli** | Cosa diventa un tratto chiuso: **Contorno** (resta una linea) o **Riempimento** (una zona piena) | Contorno |

Con **Punto dritto** e **Triplo** la lunghezza del punto è quella impostata per la Penna ([3.2](03-02-pen.it.md)). Il programma ricorda le opzioni.

## Rettangolo, poligono, stella

1. Scegli il **Rettangolo**: tasto `R`, il pulsante nella barra degli strumenti, oppure **Strumenti ▸ Rettangolo**.
2. Nella barra contestuale scegli la forma: **Rettangolo**, **Poligono** o **Stella**.
3. Trascina da un angolo all'angolo opposto della forma.
4. Tieni premuto `Maiusc` mentre trascini per un quadrato, o per un poligono o una stella regolari.

La forma diventa subito una zona **piena** (riempimento) e resta selezionata.

| Opzione | Per | Cosa fa | All'inizio |
|---|---|---|---|
| **lati** | Poligono | Il numero dei lati, da 3 a 40 | 6 |
| **punte** | Stella | Il numero delle punte, da 3 a 40 | 6 |
| **interno** | Stella | Il raggio interno, in percentuale del raggio esterno (dal 5 al 95 %) | 50 % |
| **angoli** | Tutte | Il raggio degli angoli, da 0 (angoli vivi) a 50 mm | 0 mm |

Gli angoli si possono arrotondare anche dopo, con i comandi d'angolo dello strumento nodi ([3.4](03-04-nodes.it.md)) o con **Tracciato ▸ Effetti ▸ Arrotonda gli angoli…** ([3.6](03-06-path.it.md)).

## Ellisse

1. Scegli l'**Ellisse**: tasto `E`, il pulsante nella barra degli strumenti, oppure **Strumenti ▸ Ellisse**.
2. Trascina da un angolo all'altro del riquadro che contiene l'ellisse.
3. Tieni premuto `Maiusc` per un cerchio.

Anche l'ellisse diventa una zona piena e resta selezionata. L'Ellisse non ha opzioni.

## Tasti

| Strumento | Tasto | Mentre trascini |
|---|---|---|
| Mano libera | `F` | — |
| Rettangolo, poligono, stella | `R` | `Maiusc`: quadrato, forma regolare |
| Ellisse | `E` | `Maiusc`: cerchio |

Rettangolo ed Ellisse si disegnano sempre da un angolo all'altro: non c'è un tasto per disegnarli dal centro. Per mettere la forma al centro del telaio usa poi **Oggetto ▸ Centra nel telaio** ([3.1](03-01-select.it.md)).

## Esempio: una toppa a stella con il bordo a mano

![La stella piena e la linea satin di 2 mm](images/03-03-esempio-stella.it.png)

1. Premi `R` e scegli **Stella**, **punte** `5`, **interno** `45 %`.
2. Tieni premuto `Maiusc` e trascina: una stella regolare piena.
3. **Oggetto ▸ Centra nel telaio**.
4. Premi `F`, scegli **Risultato: Satin** e scrivi `2` nella larghezza della colonna.
5. Disegna a mano una linea ondulata sotto la stella: diventa una colonna satin.

## Errori tipici

- **«Il rettangolo è venuto pieno, volevo solo il contorno».** Rettangolo, poligono, stella ed ellisse sono sempre riempimenti. Per un contorno cambia il tipo di punto nel pannello delle proprietà, oppure crea un contorno con **Tracciato ▸ Contorni e offset…** ([3.6](03-06-path.it.md)).
- **«Il tratto a mano libera non si è chiuso».** Non sei tornato abbastanza vicino all'inizio: ripassa sul punto di partenza.
- **«Il tratto a mano libera chiuso è solo una linea».** **Anelli** è su **Contorno**: scegli **Riempimento**.
- **«La curva a mano libera ha troppi angoli».** Aumenta **Ammorbidimento** o abbassa **Angoli**.
