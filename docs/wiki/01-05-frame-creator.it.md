# 1.5 Frame Creator

Il **Frame Creator** fa telai tuoi, più completi di quelli della finestra **Nuovo telaio** ([1.3](01-03-new-design.it.md#i-miei-telai)): oltre a misure e forma, gli angoli stondati, la misura esterna, la marca e il codice. Li disegni, li provi sopra il disegno aperto e li salvi con un nome. Poi li trovi negli elenchi dei telai, nel gruppo **I miei telai (preset)**.

## Dove si trova

**Strumenti ▸ Frame Creator**. Nel pannello di sinistra si apre una linguetta nuova, accanto alla sequenza di cucitura e ai problemi; il disegno resta aperto accanto. Per chiuderla premi la × sulla linguetta. Se la chiudi e la riapri mentre il programma è aperto, ritrovi il lavoro come l'avevi lasciato.

Quando il telaio del disegno è uno dei tuoi preset, **Modifica telaio** nella sezione **Telaio** della scheda **Disegno** apre il Frame Creator su quel telaio.

## I quattro passi

In alto ci sono quattro pulsanti: **Apri**, **Disegna**, **Prova**, **Salva**. Funzionano come nella Varietà Creator ([4.11](04-11-variety-creator.it.md#i-quattro-passi)): avanti e indietro con i pulsanti in basso o con un clic sul passo; **Annulla nel preset** e **Ripeti nel preset** accanto al nome; «non salvato» finché ci sono modifiche da salvare.

### 1. Apri

![Il passo Apri, con la ricerca fra i telai del programma](images/01-05-apri.it.png)

- **Nuovo telaio**: un rettangolo di 150 × 150 mm, senza nome;
- **Dal telaio del disegno**: le misure del telaio del disegno aperto, senza nome;
- **Copia di un telaio NOVAstitch**: i 137 telai del programma, divisi per marca. Scrivi nel campo **Cerca un telaio** una parte del nome (per esempio «Bernina» o «oval»): restano solo quelli che la contengono. Un clic apre una copia, con «(copia)» nel nome: i telai del programma non si cambiano;
- **I miei preset**: i tuoi telai salvati. Un clic lo apre; il cestino lo elimina, dopo una domanda. I disegni che lo usano non cambiano;
- **Apri un file…**: un telaio da un file `.nsd` di preset; **Aggiorna** rilegge la cartella dei preset.

### 2. Disegna

![Il passo Disegna: il telaio in scala, con angoli stondati e misura esterna](images/01-05-disegna.it.png)

In alto c'è il telaio disegnato in scala, con le misure dell'area di cucitura. Sotto:

- **Forma**: **Rettangolo** oppure **Ovale o tondo** (un cerchio quando larghezza e altezza sono uguali);
- **Area di cucitura**: **Larghezza** e **Altezza** in mm, da 10 a 2000, come il telaio sta sulla macchina visto da sopra. Conta solo questa: il ricamo deve starci dentro;
- **Raggio degli angoli** (solo rettangolo): stonda i quattro angoli dell'area, al massimo metà del lato corto;
- **Scambia larghezza e altezza**: gira il telaio di un quarto di giro, misura esterna compresa;
- **Misura esterna**: con **Indica la misura esterna** acceso scrivi l'ingombro del telaio (all'inizio l'area più 40 mm). È solo un'informazione: nel disegno è tratteggiata;
- **Tipo**: **Piano** oppure **Da cappello**;
- **Marca e codice (facoltativi)**: la marca e il codice del produttore del telaio.

### 3. Prova

![Il passo Prova: il telaio provato sopra il disegno, un oggetto esce](images/01-05-prova.it.png)

Il telaio che stai facendo è disegnato in rosso sopra il disegno, che non cambia. Parte dall'angolo in alto a sinistra del telaio del disegno: gli oggetti restano dove sono.

Il pannello dice se il disegno ci sta:

- **Il disegno ci sta tutto**;
- **Oggetti che escono**, con i nomi (i primi 8, poi «e altri…»). Un oggetto che esce solo negli angoli stondati è segnato «(solo da un angolo)»;
- **Al centro del telaio ci starebbe: spostalo nel disegno**, quando il disegno è più piccolo del telaio ma è nel posto sbagliato.

**Usa in questo disegno** fa di questo telaio il telaio del disegno, in un solo passo: **Annulla** nel disegno (`Ctrl+Z`) torna al telaio di prima.

### 4. Salva

![Il passo Salva](images/01-05-salva.it.png)

Come nella Varietà Creator ([4.11](04-11-variety-creator.it.md#4-salva)): il **Nome** (e quello nell'altra lingua, facoltativo), **Descrizione, autore e licenza**, il **Controllo**, poi **Salva**; nel programma installato sul computer anche **Salva una copia…**, per dare il telaio ad altri in un file `.nsd`. Il controllo del Frame Creator dice anche:

- **Stesse misure di “…”**, un avviso, quando un altro telaio (tuo o del programma) ha la stessa area, la stessa forma, lo stesso raggio e lo stesso tipo;
- che il raggio è più di metà del lato corto, e quale raggio si usa;
- che la misura esterna è più piccola dell'area di cucitura.

## I tuoi telai nel disegno

Dopo il salvataggio il telaio compare nell'elenco **Telaio** della barra del disegno e in **Preimpostazione** della sezione **Telaio**, nel gruppo **I miei telai (preset)**. Sceglierlo lo mette nel disegno, come **Usa in questo disegno**.

Quando salvi un disegno che usa un tuo telaio, il file `.nsd` ne porta con sé una copia, perché anche un altro computer lo abbia ([12.4](12-04-nsd-format.it.md#file-di-preset)). I tuoi telai stanno nella stessa cartella delle varietà ([4.11](04-11-variety-creator.it.md#dove-stanno-le-varietà-salvate)).

## Gli angoli stondati nel disegno

![Un oggetto nell'angolo stondato, segnalato nei problemi](images/01-05-angoli.it.png)

Quando il telaio del disegno ha gli angoli stondati, la tela li disegna con una linea grigia. Un oggetto cucito anche fuori dagli angoli compare nel pannello **Problemi** come **Fuori dagli angoli del telaio**, con il raggio: spostalo o rimpiccioliscilo.

Anche la finestra **Esporta** lo dice, fra i controlli: **Fuori dagli angoli del telaio**, con i nomi degli oggetti (i primi tre, poi quanti altri) e il raggio. È un avviso giallo: il file si esporta lo stesso. Il controllo c'è con un formato per la macchina e una copia sola ([11.1](11-01-export.it.md)).

![L'avviso degli angoli stondati nella finestra Esporta](images/01-05-esporta.it.png)

## Esempio: un telaio quadrato stondato

![Prova: il telaio rosso sopra il disegno](images/01-05-esempio-quadrato-stondato.it.png)

1. **Strumenti ▸ Frame Creator**, poi **Nuovo telaio**.
2. **Larghezza** 80, **Altezza** 80, **Raggio degli angoli** 15.
3. Vai a **Prova**: il telaio rosso compare sopra il disegno e il pannello dice quali oggetti escono.
4. Vai a **Salva**, scrivi «Quadrato 80 stondato» e premi **Salva**.
5. Nell'elenco **Telaio** ora c'è, nel gruppo **I miei telai (preset)**.

## Errori tipici

- **Il raggio non va oltre un certo valore.** Il raggio arriva al massimo a metà del lato corto: oltre, il telaio sarebbe un ovale. Per un telaio tondo scegli **Ovale o tondo**.
- **Il disegno «esce» ma il telaio è grande abbastanza.** Il telaio provato parte dall'angolo in alto a sinistra: se il pannello dice «Al centro del telaio ci starebbe», sposta il disegno (per esempio con **Centra nel telaio**, nella riga fissa).
- **Cambiare un telaio del programma.** Non si può: aprilo con **Copia di un telaio NOVAstitch** e salvalo con un altro nome.
- **Contare sulla misura esterna.** Il programma controlla solo l'area di cucitura: la misura esterna è un'informazione.
