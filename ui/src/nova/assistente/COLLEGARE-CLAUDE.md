# Collegare Claude a NOVAstitch Designer

Con l'assistente, un'app di chat lavora sul disegno aperto nel programma. Tu decidi, il modello esegue. Ogni azione del modello è un passo di Annulla: Ctrl Z la toglie.

Il collegamento passa dal comando `novastitch mcp`. Su Windows è il file `novastitch.exe`, installato accanto al programma. Su Linux è un file a parte.

## 1. Nel programma

1. Apri **Preferenze ▸ Assistito**.
2. Accendi **Consenti il collegamento**. Il programma ascolta solo su questo computer, con una chiave nuova a ogni avvio. All'inizio l'interruttore è spento.
3. Nella stessa scheda, sotto **Cartella ASSISTENTE**, vedi se ci sono i due file delle istruzioni per il modello: `manuale-modelli.md` e `regole-digitalizzatore.md`. Se mancano, premi **Apri la cartella** e mettili lì. Il programma non li cambia mai.

## 2. Claude for desktop

1. In **Preferenze ▸ Assistito** premi **Copia la configurazione per Claude**.
2. In Claude for desktop apri **Impostazioni ▸ Sviluppatore ▸ Modifica configurazione**. Si apre la cartella del file `claude_desktop_config.json`: aprilo con un editor di testo.
3. Se il file è vuoto, incolla tutto quello che hai copiato. Se ha già una sezione `mcpServers`, aggiungi dentro solo la voce `"novastitch": { … }`.
4. Salva il file, chiudi Claude del tutto e riaprilo.
5. Negli strumenti della chat compare **novastitch**.

Su Linux il programma non sa dove sta `novastitch`. Nella configurazione c'è `/percorso/di/novastitch`: sostituiscilo con il percorso vero del file.

## 3. Claude Code

1. In **Preferenze ▸ Assistito** premi **Copia la riga**.
2. Incollala in un terminale ed eseguila. La riga è:

   ```
   claude mcp add --scope user novastitch -- <percorso di novastitch> mcp
   ```

3. Controlla con `claude mcp list`: deve comparire `novastitch`.

## 4. La prima volta

1. Apri il disegno nel programma, con l'assistente acceso.
2. Scrivi nella chat, per esempio: «leggi le istruzioni di NOVAstitch e poi dimmi cosa c'è nel disegno».
3. Alla prima richiesta di ogni avvio il programma chiede: **Un'app di chat vuole collegarsi a NOVAstitch Designer per lavorare sul disegno aperto. Consenti?**
   - **Consenti**: il modello può lavorare fino alla chiusura del programma.
   - **Rifiuta**: il modello non può fare niente fino al prossimo avvio, o finché non spegni e riaccendi l'assistente.

Per dire «lì» al modello usa lo strumento **Indica** (tasto I): con un clic segni un punto sul telaio, trascinando segni una zona. Esc toglie il segno.

## Se qualcosa non va

- «Il programma non è aperto»: apri NOVAstitch Designer e accendi l'assistente. Le istruzioni il modello le legge anche a programma chiuso.
- «L'assistente è spento»: accendilo in **Preferenze ▸ Assistito**.
- «L'utente sta trascinando un oggetto»: finisci il trascinamento, poi il modello riprova.
- Ogni rifiuto dice il motivo, e il disegno resta com'era.

Non verificato: i nomi esatti dei menu di Claude for desktop nella versione italiana, e la prova con Claude for desktop sul programma vero.
