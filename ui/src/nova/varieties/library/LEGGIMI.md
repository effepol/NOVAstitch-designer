# Varietà incluse (modulo n)

Dal 22/12 il programma legge le sue varietà dai preset di base (`nova/base-presets/varieta.nsd`, modulo q). Questi JSON dicono le stesse cose (un test lo controlla) e restano finché i test del motore li leggono (`crates/core/src/stitches/variety.rs`).

Un file JSON per varietà: `id`, `name` (`it`, `en`), `type` (`tatami` o `satin`), `values`.

- tatami: `maxStitchLength` (una sola lunghezza, mm: il campo normale del tatami, che resta modificabile) oppure `lengthPattern` (lunghezze in mm usate a turno lungo la riga); `offsetPattern` (spostamento della riga k, quota della lunghezza da 0 a 1, ciclico; 1 = 0)
- satin: `splitLengthPattern`, `splitOffsetPattern` (gli stessi, per i punti spezzati)

Numeri con al massimo 6 decimali. Un file non valido è saltato.

In questa cartella: Incluse: Lungo-corto (tatami e satin; valori provvisori), Piatto, Multicolonna, Rotante, Zig-zag, Mattoni (01/12, solo tatami). I nomi sono nostri.

## Carving

Nel pannello Varietà del tatami, sotto «Carving», ci sono anche i cinque carving di Filum (Rombi, Onde, Spina di pesce, Mattoni, Cerchi) con la misura in mm (da 1 a 40, campi `carve` e `carveSize` del tatami). Varietà e carving sono una scelta sola: scegliere un carving toglie la varietà e il casuale; scegliere una varietà, o «Normale», toglie il carving. Il campo «Carving» di Filum non compare più nel pannello del tatami. Un file con un carving si apre con quel carving scelto. I cinque del programma sono anche loro preset di base.

## Le varietà dell'utente

Vanno nella cartella `varieta` dei dati del programma (solo desktop), con lo stesso formato:

- Windows: `%APPDATA%\app.novastitch.designer\varieta\` (di solito `C:\Users\<nome>\AppData\Roaming\app.novastitch.designer\varieta\`)
- Linux: `~/.config/app.novastitch.designer/varieta/`
- macOS: `~/Library/Application Support/app.novastitch.designer/varieta/`

Il pulsante «Apri cartella varietà» nel pannello Varietà la crea se manca (con un `LEGGIMI.txt` che spiega il formato) e la apre. Dopo aver aggiunto un file: «Ricarica», oppure riaprire il pannello.
