# Strumenti dell'assistente (modulo p)

Elenco per il capitolo 3 del manuale per modelli (modulo w). È fatto da `ui/src/nova/assistente/strumenti.json`, lo stesso file che `novastitch mcp` mostra al modello: non si scrive a mano.

Regole comuni:

- Misure in millimetri sul telaio: x verso destra, y verso il basso, 0,0 nell'angolo in alto a sinistra del telaio. Angoli in gradi.
- Ogni strumento che cambia il disegno è un passo di Annulla. La selezione non è un passo.
- Gli strumenti che lavorano su oggetti, senza `ids`, usano gli oggetti selezionati dall'utente.
- Un valore fuori dai limiti, un parametro sconosciuto o un oggetto che non c'è vengono rifiutati con il motivo (codice, campo, motivo in italiano e in inglese) e il disegno non cambia.
- Gli strumenti del programma rispondono solo con il programma aperto, l'assistente acceso nelle Preferenze ▸ Assistito e il permesso dato dall'utente alla prima connessione.

## `read_instructions` — Leggi le istruzioni

Dove: riga di comando (risponde anche a programma chiuso).

Read the instructions for working in NOVAstitch Designer: the manual for models and the digitizer's rules, from the user's ASSISTENTE folder. Read them before your first action on a design. Works with the program closed too.

| Parametro | Tipo | Obbligatorio | Limiti e valori | Descrizione |
|---|---|---|---|---|
| `which` | string | no | uno di: `all`, `manual`, `rules`; predefinito `"all"` | all: both files; manual: the manual for models; rules: the digitizer's rules. |

## `program_status` — Stato del programma

Dove: programma aperto, assistente acceso.

Whether NOVAstitch Designer is open with the assistant switched on, and the name of the open design. Changes nothing.

Nessun parametro.

## `read_design` — Leggi il disegno

Dove: programma aperto, assistente acceso.

Read the open design: the hoop and inside_hoop (false: a visible object is off the hoop, the export's only true block: say so and propose to centre or reduce the design, then let the user choose), the guides the user dragged out of the rulers (guides: axis x a vertical line at x = at, axis y a horizontal line at y = at; read only: to line things up with them use their numbers), threads, objects in sewing order (id, name, stitch type (none: a path without stitches, from an SVG; suggested: the stitch the import would give), style card, box, inside_hoop, stitch values, start and end points (S and E; on a line or a column the first and the last stitch are there), ties, connection to the next, variety (kind, the variety in use, its family and its warning when it has one), underlay; a satin's sharp corners: corners, each with its number, the path and node it sits on, and its type: normal, mitred, capped, overlap, free or none), the letterings (group, text, font, height, spacings, objects, box), the «Dividi e dirigi» groups (split_groups: pieces, cuts, directions, start, end, overlap, corners), the selection, the point, or the area and line, the user marked with the «Indica» tool (indicated: a click gives a point; a drag an area and the line from where it was pressed to where it was let go), the stitch styles you can use, and whether Undo and Redo can go. All lengths in mm on the hoop: x to the right, y down, 0,0 the hoop's top-left corner. Changes nothing. Read it before changing the design, and again after the user has worked on it.

Nessun parametro.

## `add_shape` — Aggiungi forma

Dove: programma aperto, assistente acceso.

Add one shape to the design, as the shape tools and the pen make it: one Undo step. The new object is selected. rect, ellipse, polygon, star: give the box size w × h (mm) and either its centre (center) or its top-left corner (x, y); to put it where the user pointed, use read_design's indicated point as center. path: give its points (nodes) and whether it is closed. stitch: fill (tatami, a closed shape only), satin (a satin along the outline), running or triple; left out: fill for a closed shape, running for an open path. Shapes smaller than 0.5 mm are refused.

| Parametro | Tipo | Obbligatorio | Limiti e valori | Descrizione |
|---|---|---|---|---|
| `kind` | string | sì | uno di: `rect`, `ellipse`, `polygon`, `star`, `path` | The shape. |
| `center` | array di number | no | 2 elementi | The box's centre [x, y], mm. Not with x, y. |
| `x` | number | no | — | The box's left edge, mm. |
| `y` | number | no | — | The box's top edge, mm. |
| `w` | number | no | min 0.5; max 2000 | Width, mm. |
| `h` | number | no | min 0.5; max 2000 | Height, mm. |
| `radius` | number | no | min 0; max 1000 | rect: rounded corners, mm (0: square corners). |
| `sides` | integer | no | min 3; max 24 | polygon: sides; star: points (default 6). |
| `inner` | number | no | min 0.05; max 0.95 | star: the inner points' distance, 0–1 of the outer (default 0.5). |
| `nodes` | array di [number, …] | no | da 2 a 2000 elementi | path: its points [[x, y], …], mm. |
| `closed` | boolean | no | — | path: closed (at least 3 points) or open. |
| `stitch` | string | no | uno di: `fill`, `satin`, `running`, `triple` | The stitch, with its usual values. |
| `thread` | string | no | — | A thread id of the design (read_design); left out: the design's first thread. |
| `name` | string | no | — | The name's base, e.g. «Quadrato» → «Quadrato 1»; left out: the tool's. |

## `transform` — Trasforma

Dove: programma aperto, assistente acceso.

Move, scale, rotate, mirror or skew objects, as the Transform panel does: one of these per call, one Undo step. Locked objects are left as they are. scale_percent: 80 makes them 20 % smaller («stringilo del 20 %»), 120 20 % bigger; scale_axis says on which side (both, width, height). Scale, rotation and skew go about the objects' middle unless about is given. The answer gives each object's box and inside_hoop, and design_inside_hoop (false: say so and propose to centre or reduce).

| Parametro | Tipo | Obbligatorio | Limiti e valori | Descrizione |
|---|---|---|---|---|
| `ids` | array di string | no | almeno 1 elementi | The objects' ids (from read_design). Left out: the objects the user has selected. |
| `move` | array di number | no | 2 elementi | Move by [dx, dy], mm. |
| `scale_percent` | number | no | min 1; max 1000 | New size in % of the current one. |
| `scale_axis` | string | no | uno di: `both`, `width`, `height` | With scale_percent: both sides, only the width, only the height. Left out: both. |
| `rotate` | number | no | min -360; max 360 | Degrees, clockwise. |
| `mirror` | string | no | uno di: `h`, `v` | h: left to right; v: top to bottom. |
| `skew` | array di number | no | 2 elementi | Skew [x, y] in degrees, each under 80. |
| `about` | array di number | no | 2 elementi | The point [x, y] to scale, rotate or skew about, mm. |

## `set_stitch` — Cambia punto

Dove: programma aperto, assistente acceso.

Change the stitch of objects: one Undo step. Either style, a style card's id from read_design's styles (tatami, satin, run, triple, …: as clicking the card in the Stitch panel), or values, some of the stitch's values (read_design gives each object's values; names, units and limits as the Stitch panel's; a value out of range is refused with the reason). satin on a closed shape 6 mm wide or more makes a satin along its outline (made: satin_contour); a closed shape narrower than 6 mm becomes a satin column that fills it, whatever stitch it had (made: satin_column, its new objects selected, one shape per call, one Undo step); a piece that is no column (a bar crossing a stem) is refused with the cut to give split_and_direct. A path without stitches (stitch none, from import_svg): give it a style (its suggested one, or another the user prefers) only after the user said yes in the chat.

| Parametro | Tipo | Obbligatorio | Limiti e valori | Descrizione |
|---|---|---|---|---|
| `ids` | array di string | no | almeno 1 elementi | The objects' ids (from read_design). Left out: the objects the user has selected. |
| `style` | string | no | — | A style card's id (read_design: styles). |
| `values` | object | no | — | Stitch values to change, e.g. {"spacing": 0.4, "angle": 45}; not the type (use style). |

## `undo` — Annulla

Dove: programma aperto, assistente acceso.

Undo the last change of the design, as Ctrl Z (the user's changes too). Each of your changes is one step.

Nessun parametro.

## `redo` — Ripeti

Dove: programma aperto, assistente acceso.

Redo the change undone last, as Ctrl Y.

Nessun parametro.

## `new_design` — Disegno nuovo

Dove: programma aperto, assistente acceso.

Start a new, empty design, as File ▸ New: if the open design has unsaved changes the program asks the user first, and if the user keeps it nothing changes. One Undo step: Ctrl Z brings the design before back. The new design is not linked to the old file.

Nessun parametro.

## `select_objects` — Seleziona

Dove: programma aperto, assistente acceso.

Select objects in the program, as clicking them: the user sees them selected, and the tools that take ids use the selection when ids are left out. Not an Undo step (the selection is not part of the design). ids: the objects to select ([] selects nothing); all: every visible object.

| Parametro | Tipo | Obbligatorio | Limiti e valori | Descrizione |
|---|---|---|---|---|
| `ids` | array di string | no | — | The objects to select; [] clears the selection. |
| `all` | boolean | no | — | true: every visible object. |

## `delete_objects` — Elimina

Dove: programma aperto, assistente acceso.

Delete objects, as the Delete key: one Undo step. A locked object is never deleted: if one of them is locked the request is refused and nothing is deleted.

| Parametro | Tipo | Obbligatorio | Limiti e valori | Descrizione |
|---|---|---|---|---|
| `ids` | array di string | no | almeno 1 elementi | The objects' ids (from read_design). Left out: the objects the user has selected. |

## `duplicate_objects` — Duplica

Dove: programma aperto, assistente acceso.

Duplicate objects, as Duplicate: the copies go 5 mm right and down, named «… copy», and are selected. One Undo step. Returns the copies' ids. The answer says design_inside_hoop.

| Parametro | Tipo | Obbligatorio | Limiti e valori | Descrizione |
|---|---|---|---|---|
| `ids` | array di string | no | almeno 1 elementi | The objects' ids (from read_design). Left out: the objects the user has selected. |

## `set_thread` — Filo e colore

Dove: programma aperto, assistente acceso.

Give objects a thread: either a thread of the design (thread: its id, from read_design) or a colour (color: #rrggbb), which uses the design's thread of that colour or adds a new one (name: its name, else the colour). One Undo step. Locked objects are left.

| Parametro | Tipo | Obbligatorio | Limiti e valori | Descrizione |
|---|---|---|---|---|
| `ids` | array di string | no | almeno 1 elementi | The objects' ids (from read_design). Left out: the objects the user has selected. |
| `thread` | string | no | — | A thread id of the design. Not with color. |
| `color` | string | no | — | A colour #rrggbb. Not with thread. |
| `name` | string | no | — | With color: the new thread's name. |

## `list_fonts` — Elenco dei font

Dove: programma aperto, assistente acceso.

The fonts a lettering can use: the program's (bundled), the downloads (usable only once installed in Preferences ▸ Downloads), and the user's own (the FONT folder and imported fonts). Each with its key (what add_text and set_text take), name, kind (embroidery: digitized letters; outline: a TrueType/OpenType font filled by the program), from and usable. Changes nothing.

Nessun parametro.

## `add_text` — Nuova scritta

Dove: programma aperto, assistente acceso.

Add a lettering, as the Lettering tool makes it: the text in a font, the cap height in mm, placed with the middle of the first line's baseline at position. One Undo step; the new lettering is selected. Answers its group (for set_text), its objects, its box and whether it is inside the hoop. A text with no letter in the font, a font that is not there, a height out of the panel's range (2–200 mm) are refused.

| Parametro | Tipo | Obbligatorio | Limiti e valori | Descrizione |
|---|---|---|---|---|
| `text` | string | sì | — | The text; new lines with \n. |
| `font` | string | no | — | A font key from list_fonts; left out: the program's default font. |
| `height` | number | sì | min 2; max 200 | Cap height, mm. |
| `position` | array di number | sì | 2 elementi | [x, y] in mm on the hoop: the middle of the first line's baseline. To put it where the user pointed, use read_design's indicated point. |
| `thread` | string | no | — | A thread id of the design; left out: the design's first thread. |

## `set_text` — Cambia scritta

Dove: programma aperto, assistente acceso.

Change a lettering (read_design: letterings): its text, font, cap height or spacings; the letters are made again as in the Lettering panel, what was set on them stays. One Undo step; the values it already has: no step, changed false. A locked lettering is refused; one the user changed while its letters were being made is refused (read the design again).

| Parametro | Tipo | Obbligatorio | Limiti e valori | Descrizione |
|---|---|---|---|---|
| `group` | string | sì | — | The lettering's group (read_design: letterings, or add_text's answer). |
| `text` | string | no | — | The new text. |
| `font` | string | no | — | A font key from list_fonts. |
| `height` | number | no | min 2; max 200 | Cap height, mm. |
| `letter_spacing` | number | no | min -10; max 50 | Extra space between letters, mm. |
| `word_spacing` | number | no | min -5; max 20 | Extra space between words, mm. |
| `line_spacing` | number | no | min 0.6; max 2.5 | Line height, times the font's. |

## `stitch_count` — Conteggio punti e tempo

Dove: programma aperto, assistente acceso.

The stitch count and sewing time of the open design as it is now, from the engine (as the program's statistics): stitches, jumps, trims, colour changes, stops, size, thread and bobbin in metres, the time at the machine's speed, and each colour's stitches. Waits for the engine at most wait_seconds; past that it is refused and you can ask again. Changes nothing.

| Parametro | Tipo | Obbligatorio | Limiti e valori | Descrizione |
|---|---|---|---|---|
| `wait_seconds` | number | no | min 1; max 40; predefinito `20` | How long to wait for the engine, in seconds (default 20). |

## `read_warnings` — Avvisi

Dove: programma aperto, assistente acceso.

The warnings of the open design, as the program's Warnings list shows them: level (error, warning, info), the object, what and why, where on the hoop (mm), and whether the panel has a one-click fix (fixes are the user's: tell them). Waits for the engine as stitch_count. Changes nothing. Each warning has check (which check gave it). check 0.short: a sewn object smaller than the machine's minimum stitch; the machine sews it in one hole, often with a trim, a jump and a lock of its own. Tell the user and propose to join it to the piece beside it or to delete it (ask first); in a lettering it comes from the font: propose to fix the letter in the Font Creator, you cannot change a font.

| Parametro | Tipo | Obbligatorio | Limiti e valori | Descrizione |
|---|---|---|---|---|
| `wait_seconds` | number | no | min 1; max 40; predefinito `20` | How long to wait for the engine, in seconds (default 20). |
| `include_info` | boolean | no | predefinito `false` | Also the information notes (level info). |

## `look_at_design` — Guarda il disegno

Dove: programma aperto, assistente acceso.

A picture of the design as it is now, as it will be sewn (the engine's stitches, as the export's pictures draw them): kind realistic (the threads) or simple (flat lines, easier to follow directions and links). The whole design, or a zone in mm on the hoop (area), or the area the user marked with Indica (indicated: true). The longest side is max_px pixels (at most 1024). Waits for the engine at most wait_seconds. Look at it after a change to check it. Changes nothing.

| Parametro | Tipo | Obbligatorio | Limiti e valori | Descrizione |
|---|---|---|---|---|
| `kind` | string | no | uno di: `realistic`, `simple`; predefinito `"realistic"` | realistic: the threads; simple: flat lines of the stitches. |
| `area` | object | no | — | A zone {x, y, w, h} in mm on the hoop. Left out: the whole design. Not with indicated. |
| `indicated` | boolean | no | — | true: the area the user marked with Indica. Not with area. |
| `max_px` | integer | no | min 64; max 1024; predefinito `1024` | The picture's longest side, pixels. |
| `wait_seconds` | number | no | min 1; max 40; predefinito `20` | How long to wait for the engine, in seconds (default 20). |

## `set_order` — Ordine di cucitura

Dove: programma aperto, assistente acceso.

Move objects in the sewing order (the order of objects in read_design, first sewn first). The objects ids, kept in their order, go so that the first lands at place (1 = sewn first; past the end: refused with the last place). One Undo step; already in place: no step, changed false. Answers the whole order. On an optimised design (Optimise design) a move that touches its pieces is refused (optimized): tell the user that changing the order needs De-optimise, and run it (optimize_order, unoptimize) only if the user says so.

| Parametro | Tipo | Obbligatorio | Limiti e valori | Descrizione |
|---|---|---|---|---|
| `ids` | array di string | sì | almeno 1 elementi | The objects to move (from read_design), kept in this order. |
| `place` | integer | sì | min 1 | Where the first of them is sewn: 1 = first. At most the number of the other objects + 1 (the end); past that it is refused. |

## `set_start_end` — Partenza e arrivo

Dove: programma aperto, assistente acceso.

Where an object starts or ends sewing: a point [x, y] in mm on the hoop, or automatic. Point left out: the point the user marked with Indica (tool I). One Undo step. Locked objects are refused. As the S and E markers on the canvas: an ordinary object gets its own (a fill starts at the nearest place inside or on its edge; a satin column at its head starts on the rail nearest the point). On a line or a column (running, triple, satin, bisatin) S and E are exact: the first stitch is at S and the last at E. A running or triple line with S and E on the same end, or E halfway: it is sewn whole to the other end and comes back in its own holes to E (a triple keeps its passes; the way back is one simple running pass). A satin or bisatin ends on its last row at E. E alone halfway, with no S: it starts from the end nearest the thread. A piece of a «Dividi e dirigi» group moves the group's one S or E (of: group, the answer of split_and_direct); a letter of a lettering moves that letter's own S or E, snapped to the letter (of: letter, the point it got).

| Parametro | Tipo | Obbligatorio | Limiti e valori | Descrizione |
|---|---|---|---|---|
| `id` | string | sì | — | The object's id (from read_design). |
| `which` | string | sì | uno di: `start`, `end` | The start or the end. |
| `point` | array di number | no | 2 elementi | [x, y] in mm on the hoop. Left out: the user's Indica point. Not with automatic. |
| `automatic` | boolean | no | — | true: the program chooses again (the point goes). |

## `set_ties` — Fermature

Dove: programma aperto, assistente acceso.

The lock stitches at an object's start and end: both, start, end or none. A tie turned on gets the machine's standard shape. One Undo step. In Assisted the program keeps the ties at both ends: refused with the reason.

| Parametro | Tipo | Obbligatorio | Limiti e valori | Descrizione |
|---|---|---|---|---|
| `id` | string | sì | — | The object's id (from read_design). |
| `ties` | string | sì | uno di: `both`, `start`, `end`, `none` | Which ends have lock stitches. |

## `set_connection` — Collegamento al successivo

Dove: programma aperto, assistente acceso.

What comes after an object: trim (cut the thread), jump (locked, a jump, no trim), join (sewn through with running stitches, no locks) or auto (the program decides by the distance). One Undo step. In Assisted the program decides: refused with the reason.

| Parametro | Tipo | Obbligatorio | Limiti e valori | Descrizione |
|---|---|---|---|---|
| `id` | string | sì | — | The object's id (from read_design). |
| `link` | string | sì | uno di: `trim`, `jump`, `join`, `auto` | The connection to the next object. |

## `optimize_order` — Ottimizza l'ordine

Dove: programma aperto, assistente acceso.

Optimise or de-optimise the sewing order of the whole design (Optimise design / De-optimise). It changes the whole order, so only after the user said yes in the chat (user_confirmed: true). optimize: only on a finished design (design_finished: true; else ask the user «Hai finito il disegno? Ottimizza va fatto a disegno finito e cambia tutto l'ordine; per cambiarlo dopo si usa De-ottimizza»), and not on a design already optimised (de-optimise first). Then the program shows its own confirmation window and waits for the user's click, 2 minutes at most. Answers confirmed (false: cancelled or no answer, the design did not change: do not try again by yourself, ask the user), changed (false with confirmed true: the design stays as it is; why says why: same, worse or red), the order and a message (the program's own: the measures before → after, tell them to the user); a change is one Undo step. Left as it is, the user reads only «Nessun miglioramento trovato»: tell them why in plain words. Refused with code changed when the design changed meanwhile: read it again and ask the user whether to try again.

| Parametro | Tipo | Obbligatorio | Limiti e valori | Descrizione |
|---|---|---|---|---|
| `action` | string | sì | uno di: `optimize`, `unoptimize` | optimize = Optimise design; unoptimize = De-optimise (the design before back). |
| `user_confirmed` | boolean | sì | — | true only when the user said yes in the chat to this action. |
| `design_finished` | boolean | no | — | optimize: true only when the user said the design is finished. |

## `import_svg` — Importa SVG

Dove: programma aperto, assistente acceso.

Import an SVG file into the open design, as File ▸ Import does. The user chooses the file in the program's window (SVG only): you give no path and never look for files. Only after the user said yes in the chat (user_confirmed: true). Shapes not already digitized come in as paths without stitches (stitch «none», shown but not stitched), each with suggested: the stitch the import would give (stitch type and style card); an SVG made with Ink/Stitch or NOVAstitch keeps its stitches. The import is centred on the hoop; one Undo step. Answers imported (false: the window was closed without a file, do not try again by yourself), the new objects (id, name, stitch, suggested, box, inside_hoop), inside_hoop and a message. Then read the design, propose the stitches to the user and set them with set_stitch only after their yes; off the hoop: propose to centre or reduce the design. Only SVG drawings. Presets (hoops, varieties, thread charts, in .nsd files) are not imported here and you cannot install them: tell the user to open the file in the program (File ▸ Open, a double click or dropping it on the window); the program shows «Installa preset» and the user chooses there.

| Parametro | Tipo | Obbligatorio | Limiti e valori | Descrizione |
|---|---|---|---|---|
| `user_confirmed` | boolean | sì | — | true only when the user said yes in the chat to importing an SVG. |

## `split_and_direct` — Dividi e dirigi

Dove: programma aperto, assistente acceso.

«Dividi e dirigi» (Split and direct): a closed shape split into satin columns (one with another stitch is split as if it had the fill). id: the shape; cuts: cut lines, each a segment [[x1, y1], [x2, y2]] in mm on the hoop across the shape; directions: direction lines, each setting the stitch angle of the column it lies in (columns with none get the automatic one: automatic_direction); start, end: where the group's sewing starts and ends (left out: the program's choice); overlap: mm between neighbouring columns (left out: the fabric's). No cut: the shape becomes one column if it is one. One Undo step; the new columns are selected. A piece that is no column (a bar crossing a stem) is refused with the cut to add; a line that does not cross the shape is refused. group (from read_design's split_groups) instead of id changes a group already made, one change per call and one Undo step each: its lines (cuts and directions replace the group's; one left out stays as it is), start and end, overlap, or unlink: true (the columns stay, no longer a group). indicated takes the user's Indica mark (tool I) as one of them: cut or direction (the line of a drag, pressed → let go), start or end (a click's point); added to the lines given, or to the group's. start and end must be on the hoop while the shape is inside it; with the shape itself off the hoop they are taken, and inside_hoop in the answer says whether the group is on the hoop (if not, propose to centre or reduce the design). By hand, if the user asks: in the «Dividi e dirigi» tool the left button draws a cut and the right button draws a direction. A drag always draws a new line, even from another line's end; to move an end, first click its line to choose it (it shows a white line under it), then drag the end with that line's button (the left for a cut, the right for a direction). A drag whose two ends end up at the same point makes no line: the status line says it is too short.

| Parametro | Tipo | Obbligatorio | Limiti e valori | Descrizione |
|---|---|---|---|---|
| `id` | string | no | — | The closed shape to split (from read_design). Not with group. |
| `group` | string | no | — | A group already made (read_design: split_groups). Not with id. |
| `cuts` | array di [array, …] | no | da 0 a 50 elementi | Cut lines, each [[x1, y1], [x2, y2]] in mm, across the shape. |
| `directions` | array di [array, …] | no | da 0 a 150 elementi | Direction lines, each [[x1, y1], [x2, y2]] in mm, inside the column it sets the angle of. Each one wholly inside one piece: one that goes out of its piece is refused, with its number; ask the user to correct it. |
| `start` | array di number | no | 2 elementi | [x, y] in mm: where the group's sewing starts. |
| `end` | array di number | no | 2 elementi | [x, y] in mm: where the group's sewing ends. |
| `overlap` | number | no | min 0; max 3 | Overlap between neighbouring columns, mm. Left out: the fabric's. |
| `indicated` | string | no | uno di: `cut`, `direction`, `start`, `end` | The user's Indica mark as a cut or a direction (a drag's line) or as the start or the end (a click's point). |
| `unlink` | boolean | no | — | With group: true unlinks it (the columns stay). |

## `set_corners` — Angoli del satin

Dove: programma aperto, assistente acceso.

The type of the sharp corners of a satin, as module m's «Angoli» buttons: normal, mitred, capped (a cap across the corner) or overlap (the two arms overlapping in the corner); or free («Rendi modificabile»: the corner's lines become ordinary lines the user moves by hand, and no type remakes them). On one corner (corner: its number, from read_design's corners or corner_types; the buttons say «Angolo 1 di N» for corner 0) or, left out, on every corner of the satin or of the «Dividi e dirigi» group it is a piece of: a type goes on every corner that is not free, free on every corner. One Undo step; a satin that becomes columns (mitred, capped, overlap) is replaced by a group: the answer gives its new objects. The answer gives corner_types, each corner's number and type (normal, mitred, capped, overlap, free, none: its stitches follow lines away from it; a satin with no line at all is normal, sewn the same). A type that would leave a piece that is no column: refused (not_a_column) with the types that can go on that corner: ask the user which one. No sharp corner: no step, corners 0. The type it already has: no step, changed false. Only satins and the pieces of a group. To round corners with a radius (any object, the user says «arrotonda»), use edit_nodes with action round, not this tool.

| Parametro | Tipo | Obbligatorio | Limiti e valori | Descrizione |
|---|---|---|---|---|
| `id` | string | sì | — | A satin, or a piece of a «Dividi e dirigi» group (from read_design). |
| `style` | string | sì | uno di: `normal`, `mitred`, `capped`, `overlap`, `free` | The corners' type; free: «Rendi modificabile». |
| `corner` | integer | no | min 0 | One corner: its number (from 0, in the order of the shape's nodes, as read_design's corners). Left out: every corner. |

## `read_nodes` — Leggi i nodi

Dove: programma aperto, assistente acceso.

The nodes of one object, as the node tool shows them: for each path (numbered from 0) whether it is closed and its nodes (numbered from 0), each with its point in mm on the hoop, corner or smooth, and turn_deg, how much the line turns there (0 = straight; null at the ends of an open path). Also locked, lettering (a lettering's letters are the Text panel's: edit_nodes refuses it), rail_satin (a two-rail satin: its rails' nodes are paired) and split_group (a piece of a «Dividi e dirigi» group: edit_nodes refuses it). Changes nothing.

| Parametro | Tipo | Obbligatorio | Limiti e valori | Descrizione |
|---|---|---|---|---|
| `id` | string | sì | — | The object (from read_design). |

## `edit_nodes` — Modifica i nodi

Dove: programma aperto, assistente acceso.

Change the nodes of one object, as the node tool does: one action per call, one Undo step. Nodes are named {path, node} as read_nodes gives them. move: nodes by [dx, dy] mm, or one node to [x, y] (its handles move with it); a node moved off the hoop is refused. add: a node on path's segment (segment k goes from node k to node k+1), at the fraction t (0-1, inside) or at the point of the line nearest to at (with segment: of that segment only); the shape stays the same; the answer gives new_node. delete: nodes; keep_shape true fits the curve to the old shape (Shift+Delete), false keeps the neighbours' handles (Delete); a path keeps at least 2 nodes (3 if closed). round: the corners at nodes, or all: true for every corner, with radius mm, style round (default), inverted (a scallop) or chamfer (a straight cut), as Path ▸ Effects ▸ Round corners; a radius that does not fit a short segment is made smaller: the answer gives corners, the radius asked and used at each one, and a note when any was smaller. On a two-rail satin, add and delete act on both rails (the pair of nodes); round is refused. A lettering and a piece of a «Dividi e dirigi» group are refused (change the group's lines with split_and_direct). indicated: true takes the user's Indica point (tool I): the place for add, the nearest node of the object for the other actions.

| Parametro | Tipo | Obbligatorio | Limiti e valori | Descrizione |
|---|---|---|---|---|
| `id` | string | sì | — | The object (from read_design). |
| `action` | string | sì | uno di: `move`, `add`, `delete`, `round` | What to do. |
| `nodes` | array di object | no | almeno 1 elementi | move, delete, round: the nodes. |
| `by` | array di number | no | 2 elementi | move: [dx, dy] in mm. Not with to. |
| `to` | array di number | no | 2 elementi | move, one node: [x, y] in mm on the hoop. Not with by. |
| `path` | integer | no | min 0 | add: the path (read_nodes). |
| `segment` | integer | no | min 0 | add: the segment, from node segment to the next. Needed with t; with at, the nearest point of this segment only. |
| `t` | number | no | min 0; max 1 | add: where on the segment, 0-1 (not 0 or 1). Not with at. |
| `at` | array di number | no | 2 elementi | add: [x, y] in mm; the node goes on the nearest point of the line. Not with t. |
| `keep_shape` | boolean | no | — | delete: true keeps the curve's shape (Shift+Delete). Left out: false. |
| `all` | boolean | no | uno di: `true` | round: every corner of the object. Not with nodes. |
| `radius` | number | no | min 0.1; max 100 | round: the radius in mm. |
| `style` | string | no | uno di: `round`, `inverted`, `chamfer` | round: the corner's shape. Left out: round. |
| `indicated` | boolean | no | uno di: `true` | The user's Indica point (tool I): for add the place, else the nearest node. Not with nodes, all, t or at. |

## `list_varieties` — Elenco delle varietà

Dove: programma aperto, assistente acceso.

The stitch varieties you can give, for tatami and for satin, as the program's varieties window lists them: «normale» (no variety), the program's varieties (more than a hundred), for tatami Filum's carvings (carve:…), and the user's own (user: true; one made in the Variety Creator has an id «preset:…»). Those the program no longer offers are not listed. With no filter: only the families (id, name and how many varieties each has for tatami and for satin), count, «normale» and the user's own; then ask again with a filter. With family (an id of families), search (words of a name or of a family, in Italian or English; accents and capitals do not count) or kind (one kind only): the varieties, each with its id, name, family (null: in no family) and warning, when it has one: what to know before sewing it (a minimum size, a fabric); tell it to the user before giving the variety. To look at all of them with pictures, minimum sizes and fabrics, the user opens the program's catalogue: Help ▸ Catalogo delle varietà (PDF), or «Catalogo (PDF)» in the varieties window; you cannot open it. Changes nothing.

| Parametro | Tipo | Obbligatorio | Limiti e valori | Descrizione |
|---|---|---|---|---|
| `kind` | string | no | uno di: `tatami`, `satin` | Only the varieties of this kind. |
| `family` | string | no | uno di: `plain`, `weave`, `lines`, `geometric`, `animal`, `stone`, `plant`, `elements`, `metal`, `edge`, `figure` | Only the varieties of this family. |
| `search` | string | no | — | Words of the name, in Italian or English; accents and capitals do not count. |

## `set_variety` — Varietà

Dove: programma aperto, assistente acceso.

Give objects a stitch variety, as the «Varietà» fields of the Stitch panel: variety (an id from list_varieties; a «preset:…» variety is given alone, with no random and no bisatin; «normale» takes it away; a variety the program no longer offers is refused (retired), except on objects that have it already; a carving takes the variety and «Casuale» away), random («Casuale» on or off) and, for satin, bisatin. All the objects must be tatami, or all satin (read_design: variety.kind); a stitch that takes no variety is refused. One Undo step; nothing to change: no step, changed false. The answer gives each object's variety, family and warning, when it has one: tell it to the user.

| Parametro | Tipo | Obbligatorio | Limiti e valori | Descrizione |
|---|---|---|---|---|
| `ids` | array di string | no | almeno 1 elementi | The objects' ids (from read_design). Left out: the objects the user has selected. |
| `variety` | string | no | — | A variety id from list_varieties, of the objects' kind. |
| `random` | boolean | no | — | «Casuale»: lengths and shifts at random. Not with a carving. |
| `bisatin` | boolean | no | — | Satin only: two columns side by side. |

## `set_underlay` — Sottopunti

Dove: programma aperto, assistente acceso.

The underlay of fills or satin objects, as the «Sottopunti» switches of the Stitch panel. mode auto: chosen by the shape's size and the fabric; off: none (on knit, towel, cap, fleece and piqué the engine adds a fill's underlay all the same, on purpose: the answer says so in note); on: fills get their underlay rows, with the edge run and the cross as given; satin the kinds given, the others as they are (none on yet and none given: the centre walk). Fill: edge, cross and the rows' angle, spacing, inset, stitch_length. Satin: center_walk, contour, zigzag. All the objects must be fills, or all satin (read_design: underlay); kinds and values only with mode on, within the panel's limits. One Undo step; nothing to change: no step, changed false.

| Parametro | Tipo | Obbligatorio | Limiti e valori | Descrizione |
|---|---|---|---|---|
| `ids` | array di string | no | almeno 1 elementi | The objects' ids (from read_design). Left out: the objects the user has selected. |
| `mode` | string | sì | uno di: `auto`, `off`, `on` | auto, off, or on with the kinds given. |
| `edge` | boolean | no | — | Fill: a running stitch just inside the outline, before the rows. |
| `cross` | boolean | no | — | Fill: the rows in two passes crossing at ±45° to the angle. |
| `angle` | number | no | — | Fill: the rows' angle, degrees. |
| `spacing` | number | no | — | Fill: the rows' spacing, mm. |
| `inset` | number | no | — | Fill: how far inside the outline, mm. |
| `stitch_length` | number | no | — | Fill: the underlay's stitch length, mm. |
| `center_walk` | boolean | no | — | Satin: a run down the middle of the column. |
| `contour` | boolean | no | — | Satin: a run along both sides of the column. |
| `zigzag` | boolean | no | — | Satin: a zig-zag across the column. |

## `save_as_new` — Salva come nuovo

Dove: programma aperto, assistente acceso.

Save the open design as a new NOVAstitch file (.nsd); it never writes over a file that exists. A design that came from a file is saved beside it under the first free name, e.g. «Logo (assistente 1).nsd»; a design never saved opens the Save dialog for the user to name it (a name that exists is refused). Afterwards the new file is the design's file. Not an Undo step. You cannot choose the name yourself. notice in the answer: a work still going on (e.g. «Dividi e dirigi» after Enter) is not in the file, which has the design as it was before it; tell the user, and save again when it has ended if they want it in.

Nessun parametro.

## `export_design` — Esporta

Dove: programma aperto, assistente acceso.

Export the open design for an embroidery machine. The program first asks the user in a window of its own whether to export; then the user chooses where to save in the Save dialog. If the user says no or cancels, nothing is written and the request is refused. Not an Undo step; the design does not change. Check stitch_count and read_warnings before. notice in the answer: a work still going on (e.g. «Dividi e dirigi» after Enter) is not in the exported file, which has the design as it was before it; tell the user, and propose to export again when it has ended. pes_version (PES only): 6 by default, with the design's exact threads; 1 only if the user chose it by hand in Export or Settings (for very old machines). stops_saved_as_colour_changes (VP3, SEW): these formats have no stop, so each stop was saved as a colour change to a colour that looks the same; the machine stops there. Tell the user how many.

| Parametro | Tipo | Obbligatorio | Limiti e valori | Descrizione |
|---|---|---|---|---|
| `format` | string | sì | uno di: `pes`, `dst`, `jef`, `exp`, `vp3`, `xxx`, `pec`, `u01`, `tbf`, `sew`, `gcode` | The machine format: pes (Brother, Baby Lock), dst (Tajima, every machine), jef (Janome, Elna), exp (Melco, Bernina), vp3 (Pfaff, Husqvarna Viking), xxx (Singer, Compucon), pec (Brother, stitches only), u01 (Barudan), tbf (Tajima with colours), sew (older Janome), gcode (DIY machines). |
