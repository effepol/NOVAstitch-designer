# 1.1 Installazione e primo avvio

## Dove si scarica

NOVAstitch Designer 1.0 è per **Windows** e per **Linux**. Non c'è una versione per macOS.

Le versioni del programma sono nella pagina [Releases](https://github.com/effepol/novastitch-designer/releases) del progetto. Ogni versione ha i file di installazione per:

| Sistema | File | Quale scegliere |
|---|---|---|
| Windows | `.exe` | l'installazione normale |
| Windows | `.msi` | per chi installa con gli strumenti di Windows Installer |
| Linux | `.deb` | Debian, Ubuntu, Linux Mint e derivate |
| Linux | `.AppImage` | qualsiasi altra distribuzione: un solo file, senza installazione |

Il programma non ha la firma digitale: **Windows avvisa che l'editore è sconosciuto**.

## Installare

**Windows**

1. Scarica il file `.exe`.
2. Aprilo con un doppio clic. Se Windows mostra l'avviso dell'editore sconosciuto, scegli di eseguirlo comunque.
3. Segui i passi dell'installazione. Alla fine NOVAstitch Designer è nel menu Start.

**Linux, file `.deb`**

1. Scarica il file `.deb`.
2. Installalo con il gestore dei pacchetti, per esempio dal terminale: `sudo apt install ./nome-del-file.deb`.
3. Il programma compare tra le applicazioni, nella categoria della grafica.

**Linux, file `.AppImage`**

1. Scarica il file `.AppImage`.
2. Rendilo eseguibile: dal terminale `chmod +x nome-del-file.AppImage`, oppure dalle proprietà del file nel gestore dei file.
3. Aprilo con un doppio clic.

**Il comando `novastitch`**

Il comando `novastitch` serve per lavorare dalla riga di comando e per collegare Claude for desktop o Claude Code all'Assistito ([13.1](13-01-assisted.it.md)). Su Windows è installato insieme al programma, accanto a esso (`novastitch.exe`). Su Linux è un file a parte, nella release il cui nome comincia con `cli-`, nella pagina [Releases](https://github.com/effepol/novastitch-designer/releases).

## I file che il programma apre

Con l'installazione su Windows il sistema impara ad aprire con NOVAstitch Designer:

- i progetti `.nsd`, il formato di NOVAstitch Designer;
- i file di ricamo più comuni: `.pes`, `.dst`, `.jef`, `.exp`, `.vp3`, `.xxx`, `.pec`, `.u01`, `.tbf`, `.sew`, `.hus`, `.shv`, `.pcs`, `.dsb`, `.dsz`, `.ksm`, `.phb`, `.phc`, `.zxy`, `.zhs`, `.emd`, `.stx`, `.jpx`.

Un doppio clic su uno di questi file apre il programma con quel file. Se nel programma c'era un disegno con modifiche non salvate, prima ti chiede se vuoi perderle.

## Il primo avvio

Al primo avvio la tela è vuota: comincia a disegnare, oppure apri o importa un file ([1.4](01-04-files.it.md)).

Agli avvii successivi il programma riapre il disegno a cui stavi lavorando, anche se non l'avevi salvato in un file: lo tiene da parte il **salvataggio automatico** (vedi più sotto).

## La lingua

Il programma parla italiano o inglese. Al primo avvio sceglie la lingua del sistema: italiano se il sistema è in italiano, altrimenti inglese.

Per cambiarla:

1. Apri il menu **Modifica**.
2. In fondo al menu scegli **Lingua: italiano** oppure **Lingua: inglese**. La lingua scelta ha il segno di spunta.

![Il menu Modifica con la scelta della lingua](images/01-01-lingua.it.png)

La lingua cambia subito, senza riavviare, e il programma la ricorda agli avvii successivi.

## Il salvataggio automatico

Mentre lavori, il programma tiene una copia del disegno nella sua memoria e la ripristina all'avvio successivo. Non sostituisce il salvataggio: per avere un file vero usa **File ▸ Salva** (vedi [1.4 Aprire, salvare, importare](01-04-files.it.md)).

Il salvataggio automatico si regola in **Modifica ▸ Preferenze… ▸ File e dati**:

- **Salvataggio automatico**: acceso o spento (è acceso all'inizio).
- **Cancella il disegno salvato automaticamente**: toglie la copia, così al prossimo avvio non torna.

Se il salvataggio automatico è spento e chiudi la finestra con modifiche non salvate, il programma chiede conferma prima di chiudere.

## Errori tipici

- **«Il programma riapre sempre il disegno vecchio».** È il salvataggio automatico: è il disegno a cui stavi lavorando. Per partire da zero usa **File ▸ Nuovo disegno** (`Ctrl+N`).
- **«Ho perso il lavoro dopo aver cancellato il disegno salvato automaticamente».** La copia automatica non è un file. Salva sempre il lavoro con `Ctrl+S`.
- **«Il programma è in inglese».** Il sistema non è in italiano: cambia la lingua dal menu **Edit ▸ Language: Italian**.
