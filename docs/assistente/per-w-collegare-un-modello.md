# Per il modulo w: «Collegare un modello»

Dal modulo p, 07/12 (contratto rev 1895). Per ogni modello che la fase 4 aggiunge: cosa serve, quanto costa, cosa funziona e cosa no. Questo file si aggiorna a ogni modello nuovo.

**Nella 1.0 l'Assistito usa solo Claude** (decisione del Signor Poletti, rev 2241). Ollama, OpenAI e Google arrivano nella 1.5. Per la guida della 1.0 vale solo la parte su Claude. La parte su Ollama resta qui per la 1.5: nella build 1.0 Ollama non compare (né nella scelta del modello né nei testi).

«Non verificato» vuol dire: non provato con il servizio vero, solo con finti server nei test.

## Prima di tutto: due modi di collegare un modello

1. **Un'app di chat fuori dal programma** (fasi 1–3, ci sono già): Claude for desktop o Claude Code, collegati con «novastitch mcp» (Preferenze ▸ Assistito ▸ «Copia la configurazione per Claude»).
   - Usa l'abbonamento a Claude che l'utente ha già.
   - Non serve nessuna chiave API.
2. **La chat dentro NOVAstitch Designer** (fase 4, in arrivo): l'utente sceglie il modello in Preferenze ▸ Assistito ▸ «Chat nel programma».
   - Oggi c'è solo la scelta del modello con «Prova».
   - La chat (blocchi 2 e 3) non c'è ancora.

In tutti e due i modi:
- il modello usa gli stessi strumenti e le stesse istruzioni (la cartella ASSISTENTE);
- vale lo stesso interruttore.

## Claude (Anthropic, su internet)

**Cosa serve**
- Un account nella Console di Anthropic, diverso dall'abbonamento a claude.ai.
  - L'abbonamento Pro o Max **non** copre l'API: si paga a parte, con credito prepagato.
- Una chiave API, creata nella Console alla voce «API Keys». Si incolla in Preferenze ▸ Assistito e si preme «Salva la chiave».
  - Resta nel portachiavi del sistema (su Windows: Gestione credenziali).
  - Il programma non la scrive in nessun file e non la mostra più.
  - «Dimentica la chiave» la toglie.
- La connessione a internet.

**Quanto costa** (listino di Anthropic del 03/11/2026, da ricontrollare prima di pubblicare)

| Modello | Ingresso, per milione di token | Uscita, per milione di token |
|---|---|---|
| Claude Opus 5.5 (consigliato, la scelta di partenza) | 4 $ | 20 $ |
| Claude Sonnet 5.5 | 2 $ | 10 $ |
| Claude Haiku 5.5 | 0,10 $ | 0,50 $ |

- A ogni giro la chat manda al modello le istruzioni, l'elenco degli strumenti e la storia della chat. Per questo anche un messaggio corto costa più delle sue parole.
- Anche le immagini di «guarda il disegno» costano token in ingresso.
- Quanto costa un lavoro tipico: **non verificato**. Lo misuro con la build di prova e lo aggiungo qui.

**Cosa funziona**
- Gli strumenti: tutti i modelli Claude dell'elenco li usano.
- Le immagini («guarda il disegno»): i modelli Claude dell'elenco le vedono. Se l'API dice che un modello non le vede, la scheda lo avvisa.
- «Leggi i modelli» mostra i modelli che l'account può usare.

**Cosa non funziona**
- Senza internet non funziona.
- Errori che la scheda spiega a parole:
  - chiave non valida;
  - credito finito;
  - modello non disponibile per l'account;
  - servizio occupato: si riprova fra poco.

## Ollama (su questo computer) — nella 1.5

Nella build 1.0 Ollama è spento: il codice c'è, ma l'interfaccia non lo mostra. Una build fatta con `VITE_NOVA_OLLAMA=1` lo riaccende, tutto come prima.

**Cosa serve**
- Ollama installato e acceso. L'indirizzo di solito è `http://localhost:11434`; un altro computer della rete va scritto nel campo «Indirizzo».
- Almeno un modello scaricato, per esempio con `ollama pull <nome>`.
- Il modello deve **usare gli strumenti**. Senza, può rispondere ma non lavorare sul disegno.
- Per «guarda il disegno» serve anche un modello che **vede le immagini**.
- Un Ollama abbastanza recente da dire cosa sa fare ogni modello. Con uno vecchio, la scheda scrive «Ollama non dice…»: conviene aggiornarlo.

**Quanto costa**
- Niente: gira sul computer dell'utente.
- Internet serve solo per scaricare i modelli.
- Il costo vero è il computer. Quanta memoria e che scheda grafica servono, per modelli adatti agli strumenti: **non verificato**.

**Cosa funziona**
- «Leggi i modelli» mostra i modelli installati e, per ciascuno, se usa gli strumenti e se vede le immagini.
- Se non c'è un modello scelto, il programma prende il primo che usa gli strumenti.
- «Prova».

**Cosa non funziona, o funziona solo in parte**
- **Le immagini con Ollama:** solo con i modelli che le vedono.
  - Con gli altri, la chat (blocco 2) non offrirà al modello lo strumento «guarda il disegno» e lo dirà all'utente.
  - Come passare l'immagine a Ollama dopo uno strumento è ancora da provare: **non verificato**.
- **I modelli piccoli** possono sbagliare più spesso gli strumenti, o non seguire bene le istruzioni della cartella ASSISTENTE. Quali modelli vanno bene: **non verificato**. La prova del Signor Poletti dirà quali consigliare.
- **La prima risposta** può essere lenta, perché Ollama carica il modello in memoria. Il programma aspetta fino a 2 minuti.
- Errori che la scheda spiega a parole:
  - Ollama spento o indirizzo sbagliato;
  - modello non installato;
  - nessun modello scaricato.

## In arrivo

- **OpenAI e Google** (nella 1.5, rev 2241): quando li aggiungo scrivo qui le stesse voci.
- **I costi misurati** di un lavoro tipico con Claude, dopo la build di prova; **i modelli Ollama consigliati**: per la 1.5.
