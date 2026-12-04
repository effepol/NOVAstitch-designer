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
| Sottrai quella davanti | Come il comando del menu |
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

Seleziona due o più oggetti e scegli:

| Voce | Risultato |
|---|---|
| **Unisci** | Una forma sola, fatta di tutte |
| **Sottrai quella davanti** | La forma più in basso (cucita per prima) meno tutte le altre |
| **Interseca** | Solo la parte dove si sovrappongono tutte |
| **Escludi** | Le parti dove si sovrappone un numero dispari di forme (le sovrapposizioni doppie diventano buchi) |
| **Dividi in regioni** | Ogni zona di sovrapposizione diventa un oggetto a sé, con lo stile della forma che sta sopra in quella zona |
| **Generatore di forme** | Apre lo strumento descritto sopra (`B`) |

Cosa succede:

- **Unisci**, **Sottrai quella davanti**, **Interseca** ed **Escludi** sostituiscono gli oggetti selezionati con **un solo** oggetto nuovo. Il nome è quello dell'oggetto più l'operazione tra parentesi.
- Lo stile (filo e impostazioni di punto) viene dalla forma **più in alto**; con **Sottrai quella davanti**, da quella più in basso.
- Il risultato è un riempimento (un'applicazione resta un'applicazione). Se lo stile viene da un satin o da una linea, il risultato prende le impostazioni normali del riempimento; una sfumatura, un tartan o una fusione di colore vengono tolti.
- Contano anche satin e linee: un satin vale per l'area della sua colonna, una linea in punto dritto per una striscia sottile.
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
- **«Il risultato ha il colore sbagliato».** Lo stile viene dalla forma più in alto (con **Sottrai quella davanti**, da quella più in basso). Nel Generatore, dalla prima zona toccata: ricomincia il trascinamento dalla zona del colore giusto.
- **«Il risultato è vuoto».** Con **Interseca**, le forme non hanno una parte comune a tutte.
- **«Non funziona su una sfumatura o su un clone».** Sfumature, tartan e fusioni di colore tengono una sola forma per tutti i loro colori; i cloni collegati seguono il loro originale. Togli prima la sfumatura, o scollega il clone (**Modifica ▸ Scollega il clone**).
