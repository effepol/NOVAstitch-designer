# 13.1 Assistito: lavorare con Claude

Con l'**Assistito**, Claude lavora sul disegno aperto nel programma: legge il disegno, crea e cambia oggetti, ottimizza, esporta. Tu decidi, il modello esegue. Ogni azione del modello è un passo di **Annulla**: `Ctrl+Z` la toglie.

L'Assistito usa solo **Claude**, di Anthropic.

## Due modi di usarlo

| Modo | Cosa serve | Dove si parla con Claude |
|---|---|---|
| **Claude for desktop o Claude Code** | L'app di Claude che hai già, con il tuo abbonamento. Nessuna chiave API | Nell'app di Claude, fuori dal programma |
| **La chat nel programma** | Una chiave API di Anthropic e la connessione a internet | Nel pannello **Chat** di NOVAstitch Designer |

In tutti e due i modi Claude usa gli stessi strumenti del programma e le stesse istruzioni, quelle della cartella **ASSISTENTE**. In tutti e due vale lo stesso interruttore.

## Accendere l'assistente

1. Apri **Modifica ▸ Preferenze…** e scegli la scheda **Assistito**.
2. Accendi **Consenti il collegamento**. All'inizio l'interruttore è spento: «Spento: nessuna app di chat può collegarsi.» Acceso, la scheda scrive: «Acceso: il programma ascolta solo su questo computer, con una chiave nuova a ogni avvio.»
3. Sotto **Cartella ASSISTENTE** controlla i due file delle istruzioni per il modello, `manuale-modelli.md` e `regole-digitalizzatore.md`: accanto a ciascuno c'è **presente** o **manca**. Se mancano, premi **Apri la cartella** e mettili lì. Il programma non li cambia mai.

La cartella **ASSISTENTE** è nella cartella dei dati del programma. Il programma la crea al primo avvio, con un file `LEGGIMI.txt` che dice quali file metterci.

![Preferenze ▸ Assistito, interruttore spento](images/13-01-preferenze.it.png)

## Il permesso a ogni avvio

Alla prima richiesta di ogni avvio il programma chiede: «Un'app di chat vuole collegarsi a NOVAstitch Designer per lavorare sul disegno aperto. Consenti?»

- **Consenti**: Claude può lavorare fino alla chiusura del programma.
- **Rifiuta**: Claude non può fare niente fino al prossimo avvio, o finché non spegni e riaccendi l'assistente.

## Collegare Claude for desktop

1. In **Preferenze ▸ Assistito** premi **Copia la configurazione per Claude**.
2. In Claude for desktop apri **Impostazioni ▸ Sviluppatore ▸ Modifica configurazione** e apri con un editor di testo il file `claude_desktop_config.json`.
3. Se il file è vuoto, incolla tutto. Se ha già una sezione `mcpServers`, aggiungi dentro solo la voce `"novastitch"`.
4. Salva, chiudi Claude del tutto e riaprilo. Negli strumenti della chat compare **novastitch**.

Il collegamento passa dal comando `novastitch mcp`: su Windows è il file `novastitch.exe`, installato accanto al programma. Su Linux il programma non sa dove sta il file: la configurazione copiata contiene un segnaposto, e la scheda dice di sostituirlo con il percorso vero.

## Collegare Claude Code

1. In **Preferenze ▸ Assistito** premi **Copia la riga**.
2. Incollala in un terminale ed eseguila.
3. Controlla con `claude mcp list`: deve comparire `novastitch`.

## La chat nel programma

La sezione **Chat nel programma** della scheda **Assistito** sceglie il modello con cui parla la chat dentro NOVAstitch Designer.

| Riga | Cosa fa |
|---|---|
| **Modello da** | **Claude (Anthropic, su internet)** |
| **Chiave API** | Incolla la chiave e premi **Salva la chiave**. La chiave resta nel portachiavi del sistema (su Windows: Gestione credenziali): il programma non la scrive in nessun file e non la mostra più. **Dimentica la chiave** la toglie |
| **Modello** | Il modello Claude da usare. Quello di partenza è «Il modello consigliato.» **Leggi i modelli** mostra quelli che il tuo account può usare |
| **Prova** | Manda una domanda di prova. Se va: «Funziona: …» con il tempo della risposta |
| **Registra le risposte del modello (per le prove)** | Scrive ogni risposta nel file `registro-chat.jsonl` della cartella ASSISTENTE. Di solito lasciala spenta |

La chiave API si crea nella Console di Anthropic, alla voce **API Keys**. L'API di Anthropic è un servizio a parte rispetto all'abbonamento a Claude e si paga a parte.

Per aprire la chat premi il pulsante **Chat** nell'angolo della colonna degli strumenti, oppure apri il pannello **Chat** dal menu **Visualizza**. Scrivi cosa vuoi fare con il disegno e premi `Invio` (`Maiusc+Invio` va a capo). Mentre il modello lavora la chat scrive quale strumento sta usando; **Ferma** lo interrompe dopo lo strumento in corso. **Nuova chat** ricomincia da capo.

## Indica: dire «lì» al modello

Lo strumento **Indica** (`I`) segna un punto o una zona del telaio per Claude: un clic segna un punto, trascinando segni una zona. `Esc` toglie il segno. Poi nella chat puoi scrivere, per esempio, «metti qui la scritta».

## Importare un SVG

Puoi chiedere a Claude di importare un disegno SVG, per esempio «importa il mio logo SVG e dimmi che punti useresti». Claude prima ti chiede in chat se vuoi importarlo; dopo il tuo sì si apre la finestra del programma per scegliere il file, che mostra solo i file SVG. Il file lo scegli tu: Claude non indica mai un percorso e non cerca file sul computer.

Le forme arrivano come tracciati senza punto, come con **File ▸ Importa grafica o ricamo…** ([1.4](01-04-files.it.md#grafica-vettoriale-svg)): si vedono ma non si ricamano. Claude ti propone i punti da dare e li cambia solo dopo il tuo sì. L'importazione si annulla con un passo di `Ctrl+Z`.

## Esportare

Quando Claude vuole esportare il disegno per la macchina, il programma chiede: «L'assistente vuole esportare … per la macchina, in formato …. Vuoi scegliere dove salvarlo?» Con **Scegli dove** scegli tu la cartella e il nome; con **No** non si esporta niente.

Il file esce come dalla finestra **Esporta**:
- un PES esce nella **Versione PES** che hai scelto in **Esporta** ([11.1](11-01-export.it.md#le-opzioni));
- in un VP3 o in un SEW ogni fermata diventa un cambio colore, e Claude ti dice quante sono.

## Se qualcosa non va

- **«L'assistente è spento: accendilo in Preferenze ▸ Assistito.»** Accendi **Consenti il collegamento**.
- **«L'utente sta trascinando un oggetto»**: finisci il trascinamento, poi Claude riprova.
- **«Manca la chiave API: incollala e salvala.»** oppure **«La chiave API non è valida o non ha il permesso.»**: controlla la chiave nella Console di Anthropic.
- **«L'account non ha più credito.»**: aggiungi credito nella Console di Anthropic.
- **«Il server di Anthropic non risponde: controlla la connessione a internet.»**
- **«Il servizio è occupato o hai fatto troppe richieste: riprova fra poco.»**

Ogni rifiuto dice il motivo, e il disegno resta com'era.
