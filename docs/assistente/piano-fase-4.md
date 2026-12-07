# Modulo p, piano della fase 4: la chat nel programma

Dal modulo p all'Architetto, 07/12. Solo il piano, niente codice: comincio con il via.

Le fasi 1–3 lavorano da una chat fuori dal programma (Claude for desktop, Claude Code), attraverso `novastitch mcp`. La fase 4 porta la chat dentro NOVAstitch Designer: l'utente scrive in un pannello del programma, e il modello usa gli stessi strumenti.

## Cosa resta uguale

- **Gli strumenti sono gli stessi** (`strumenti.json`, 31 oggi) e passano dallo stesso lato della finestra (`handleRequest`). Valgono le stesse regole:
  - un cambio è un passo di Annulla;
  - i rifiuti dicono il motivo;
  - gli oggetti bloccati sono rifiutati.
- **Le istruzioni per il modello sono quelle della cartella ASSISTENTE**: `manuale-modelli.md` e `regole-digitalizzatore.md`, del modulo w, come per MCP.
- **L'interruttore di Preferenze ▸ Assistito vale anche per la chat**: spento, niente chat.

## I blocchi

### 1. Collegamenti ai modelli (Preferenze ▸ Assistito)

La scheda «Assistito» è già mia. Si aggiunge la parte «Modelli»:
- **Claude** (API di Anthropic): la chiave dell'utente e il modello.
- **Ollama**, sul computer: l'indirizzo, di solito `http://localhost:11434`, e il modello scelto tra quelli installati, che il programma legge da Ollama.
- Un pulsante «Prova» per ciascuno: una domanda brevissima, e la risposta dice se il collegamento funziona.

Dove stanno le cose:
- Le chiamate ai modelli partono dalla parte desktop (Rust, `src-tauri/src/nova_chat.rs`, nuovo e mio), non dalla finestra. Così la chiave non passa mai nella finestra.
- La chiave sta nel portachiavi del sistema (Windows: Gestione credenziali), non in un file.
- Dipendenze:
  - `reqwest`: c'è già in `Cargo.lock`, diventerebbe una dipendenza diretta di `src-tauri`;
  - `keyring`: nuova. Da approvare.

### 2. Il giro della chat

1. L'utente scrive.
2. Il programma manda al modello il messaggio, la storia della chat, le istruzioni e l'elenco degli strumenti.
3. Il modello risponde con testo, oppure chiede uno strumento.
4. Lo strumento gira nella finestra e la risposta torna al modello.
5. Si ripete fino alla risposta finale.

Dettagli:
- Le immagini di `look_at_design` vanno al modello come immagini.
  - Con Claude funziona sempre.
  - Con Ollama solo con i modelli che vedono le immagini. Con gli altri, la chat lo dice e lo strumento non viene offerto.
- Un pulsante «Ferma» interrompe il giro dopo lo strumento in corso: niente cambi a metà.
- Un massimo di giri per messaggio (proposta: 30), per non lasciare il modello in un giro senza fine.
- Nel programma non serve la domanda di consenso del collegamento esterno: chi scrive nella chat è l'utente stesso. Resta l'interruttore.

### 3. Il pannello della chat

- È un pannello del programma (`registerPanel`, c'è già) con:
  - i messaggi;
  - gli strumenti usati, in breve: «Aggiunto un rettangolo», «Colonna satin su "Barra"»;
  - la casella per scrivere;
  - «Ferma»;
  - «Nuova chat».
- Si apre da un pulsante della barra (`registerToolbarButton`, c'è già). Il pulsante nell'angolo della colonna arriva dopo (blocco 4).
- Testi in italiano e in inglese. L'inglese dell'interfaccia di Filum resta com'è.
- La chat non viene salvata nel disegno. Si perde chiudendo il programma: proposta, da decidere.

### 4. Il pulsante nell'angolo

Aspetta il posto «angolo» della colonna, del modulo 0: in `main` non c'è ancora. Non lo scrivo io: lo annoto. Fino ad allora, il pulsante della barra.

## Cosa manca dagli altri moduli

- **Modulo 0:** il posto «angolo» della colonna (blocco 4).
- **Modulo w:** le istruzioni per il modello. Vanno lì anche le note della prova del Signor Poletti del 07/12:
  - valori corretti in silenzio;
  - disegno fuori telaio;
  - forme difficili.
  Valgono uguali per MCP e per la chat.
- **Approvazione** delle dipendenze `keyring` e `reqwest` (diretta) in `src-tauri`.

## Test

- **Rust:** un finto server Claude e un finto server Ollama in locale. Controllano:
  - la richiesta giusta, con gli strumenti e le immagini;
  - la risposta letta bene;
  - gli errori (chiave sbagliata, Ollama spento, modello che non c'è) con il motivo in italiano.
- **Finestra:** un finto modello che chiede una serie di strumenti. Controllano:
  - gli strumenti fatti, un passo di Annulla ciascuno;
  - «Ferma» a metà;
  - il massimo di giri;
  - l'interruttore spento;
  - Annulla fino all'inizio: il disegno com'era.
- **Finestra vera** (Playwright), come `anteprima.mjs`: il pannello, un messaggio, un rettangolo fatto dal finto modello.
- **Non verificabile da qui:** Claude e Ollama veri. Serve la prova del Signor Poletti.

## Stima (ore di sessione)

| Blocco | Ore |
|---|---|
| 1. Collegamenti ai modelli, chiave nel portachiavi, «Prova» | 3 |
| 2. Il giro della chat (Claude e Ollama, immagini, Ferma) | 3,5 |
| 3. Il pannello della chat | 2,5 |
| 4. Il pulsante nell'angolo (quando c'è il posto) | 0,5 |
| Totale | circa 9,5 |

Più gli allineamenti a `main` e una build di prova alla fine.

## Da decidere

1. **Quali modelli:** Claude e Ollama tutti e due? Proposta: sì. Ollama perché il Signor Poletti lo usa già, e funziona senza chiave e senza internet.
2. **La chiave nel portachiavi del sistema** (dipendenza `keyring`) va bene?
3. **La chat persa chiudendo il programma**, o salvata da qualche parte?
4. **Il massimo di 30 giri** per messaggio va bene?
5. **L'ordine 1 → 2 → 3**, e il 4 quando il modulo 0 ha il posto?
