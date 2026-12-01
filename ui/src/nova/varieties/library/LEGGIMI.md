# Varietà incluse (modulo n)

Un file JSON per varietà: `id`, `name` (`it`, `en`), `type` (`tatami` o `satin`), `values`.

- tatami: `maxStitchLength` (una sola lunghezza, mm: il campo normale del tatami, che resta modificabile) oppure `lengthPattern` (lunghezze in mm usate a turno lungo la riga); `offsetPattern` (spostamento della riga k, quota della lunghezza da 0 a 1, ciclico; 1 = 0)
- satin: `splitLengthPattern`, `splitOffsetPattern` (gli stessi, per i punti spezzati)

Numeri con al massimo 6 decimali. Un file non valido è saltato.

Incluse: Lungo-corto (tatami e satin; valori provvisori, vedi `varieties.ts`), Piatto, Multicolonna, Rotante, Zig-zag, Mattoni (01/12, solo tatami). I nomi sono nostri.

## Le varietà dell'utente

Vanno nella cartella `varieta` dei dati del programma (solo desktop), con lo stesso formato:

- Windows: `%APPDATA%\app.novastitch.designer\varieta\` (di solito `C:\Users\<nome>\AppData\Roaming\app.novastitch.designer\varieta\`)
- Linux: `~/.config/app.novastitch.designer/varieta/`
- macOS: `~/Library/Application Support/app.novastitch.designer/varieta/`

Il pulsante «Apri cartella varietà» nel pannello Varietà la crea se manca (con un `LEGGIMI.txt` che spiega il formato) e la apre. Dopo aver aggiunto un file: «Ricarica», oppure riaprire il pannello.
