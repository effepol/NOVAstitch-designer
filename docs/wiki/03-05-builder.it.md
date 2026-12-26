# 3.5 Generatore di forme e Combina forme

Quando due o più forme si sovrappongono, il programma può combinarle: unirle in una, sottrarre l'una dall'altra, tenere solo la parte comune, dividerle nelle zone di sovrapposizione. Ci sono due modi:

- il **Generatore di forme** (`B`): trascini sulle zone sovrapposte e scegli tu, zona per zona, cosa unire e cosa eliminare;
- i comandi di **Oggetto ▸ Combina forme**: un'operazione su tutta la selezione in un colpo.

## Il Generatore di forme

### Come si usa

1. Scegli il **Generatore di forme**: tasto `B`, il pulsante nella barra degli strumenti, **Strumenti ▸ Generatore di forme**, oppure **Oggetto ▸ Combina forme ▸ Generatore di forme**.
2. Clicca un riempimento, poi `Maiusc`+clic sui riempimenti che lo sovrappongono. Sulla tela compaiono le **zone**: ogni parte coperta da una certa combinazione di forme.
3. Poi:
   - **unire**: trascina attraverso le zone da unire. Diventano una forma nuova, ritagliata dalle forme di partenza;
   - **fare di una zona una forma a sé**: clicca la zona;
   - **eliminare**: `Alt`+trascina attraverso le zone (oppure scegli **Elimina** nella barra contestuale e trascina). Le zone spariscono dalle loro forme; una forma rimasta vuota sparisce.

La forma nuova prende filo e impostazioni di punto della forma che sta sopra nella **prima** zona che hai toccato, e prende il suo posto nell'ordine di cucitura.

Il Generatore lavora solo sui **riempimenti** chiusi e visibili.

### La barra contestuale

La barra mostra «Generatore di forme · N forme» e:

| Comando | Cosa fa |
|---|---|
| **Unisci** / **Elimina** | Cosa fa il trascinamento sulle zone: unirle in una forma, oppure eliminarle |
| Dividi | Ogni zona di sovrapposizione diventa una forma a sé |
| Unisci (una forma da tutte) | Come **Oggetto ▸ Combina forme ▸ Unisci** |
| Sottrai | Come il comando del menu |
| Interseca | Come il comando del menu |
| Escludi | Come il comando del menu |

### Tasti

| Azione | Come |
|---|---|
| Scegliere una forma | Clic sulla forma (fuori dalle zone) |
| Aggiungere una forma | `Maiusc`+clic |
| Unire zone | Trascina sulle zone |
| Una zona diventa una forma a sé | Clic sulla zona |
| Eliminare zone | `Alt`+trascina |
| Togliere la selezione | Clic sul vuoto |

## Oggetto ▸ Combina forme

Seleziona due o più forme: **la prima che clicchi comanda (A)**, le altre subiscono (B). Se le selezioni con un riquadro, comanda quella più in alto nella **Sequenza**. Gli stessi comandi sono nella riga fissa in alto ([1.2](01-02-workspace.it.md#3-la-riga-fissa)), con **Scambia**: la prima B comanda e A subisce, senza rifare i clic. Quando porti il puntatore su uno di questi pulsanti, sulla tela A ha il contorno blu pieno con la scritta «A comanda», le B il contorno arancio tratteggiato con «B subisce».

| Voce | Risultato |
|---|---|
| **Unisci** | A e le B diventano una forma sola, al posto della B più in alto nella Sequenza |
| **Sottrai** | Ogni B perde la parte coperta da A; **A resta** |
| **Interseca** | Ogni B tiene solo la parte coperta da A; A esce |
| **Escludi** | A e le B diventano una forma sola fatta delle parti coperte una volta sola, al posto della B più in alto nella Sequenza |
| **Dividi in regioni** | Ogni zona di sovrapposizione diventa un oggetto a sé, con lo stile della forma che sta sopra in quella zona |
| **Generatore di forme** | Apre lo strumento descritto sopra (`B`) |

Cosa succede:

- Il risultato prende **posto e aspetto di B**: lo stesso oggetto, con il suo filo, le sue impostazioni di punto, il suo posto nella Sequenza e il suo gruppo. Una B che resta vuota esce; se resta vuoto tutto, non cambia niente.
- Una sfumatura, un tartan o una fusione di colore contano come una forma sola: tutti i loro colori cambiano insieme.
- **Parti separate**: se B resta divisa in più parti staccate di quante ne aveva, ogni parte diventa un oggetto a sé, con le stesse impostazioni di B; poi sono indipendenti. Si chiamano «nome · 1», «nome · 2»… in ordine di lettura (dall'alto in basso, poi da sinistra a destra); la «· 1» resta lo stesso oggetto. Le parti stanno una dopo l'altra al posto di B nella Sequenza. Come si collegano le cuce Ottimizza, come due oggetti qualsiasi.
- **Satin e punto dritto**: Sottrai e Interseca li tagliano lungo il bordo di A. Il punto dritto resta lo stesso oggetto (un oggetto per tratto, se resta in tratti staccati); il satin diventa un gruppo «Dividi e dirigi», con le stesse regole dei suoi tagli (un gruppo per parte staccata). **Unisci** ed **Escludi** sono spenti: sono linee, non aree (il suggerimento lo dice).
- Un gruppo «Dividi e dirigi» conta come la forma da cui è fatto. Se subisce, viene rifatto sulla forma nuova, con le sue linee che ci restano dentro (in parti staccate: un gruppo per parte, ognuno con le sue linee); se esce, esce intero. Non resta mai un gruppo rotto.
- Gli oggetti bloccati restano fuori.
- Gli angoli restano vivi, le curve vengono ricostruite morbide.

Nessuno di questi comandi ha un tasto. Tutti si annullano con `Ctrl+Z`.

## Esempio: una nuvola da tre cerchi

1. Premi `E` e disegna tre cerchi che si sovrappongono un po', in fila.
2. Premi `V` e selezionali tutti con un riquadro.
3. **Oggetto ▸ Combina forme ▸ Unisci**: i tre cerchi diventano una nuvola sola, un unico riempimento.

Lo stesso con il Generatore: premi `B`, clicca un cerchio, `Maiusc`+clic sugli altri due, poi trascina attraverso tutte le zone.

## Errori tipici

- **«Il Generatore non mostra le zone».** Le forme selezionate non sono riempimenti chiusi, o non si sovrappongono, o ne hai selezionata una sola: aggiungi le altre con `Maiusc`+clic.
- **«Il risultato ha il colore sbagliato».** Il risultato tiene l'aspetto della forma che subisce (B): forse comandava l'altra. Annulla, premi **Scambia** e rifai. Nel Generatore, lo stile viene dalla prima zona toccata: ricomincia il trascinamento dalla zona del colore giusto.
- **«Il risultato è vuoto».** Con **Interseca**, A non tocca nessuna B; con **Sottrai**, A copre tutte le B.
- **«Il Generatore di forme o Dividi in regioni non funziona su una sfumatura o su un clone».** Sfumature, tartan e fusioni di colore tengono una sola forma per tutti i loro colori; i cloni collegati seguono il loro originale. Togli prima la sfumatura, o scollega il clone (**Modifica ▸ Scollega il clone**).
