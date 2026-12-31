# 12.4 The .nsd format

NOVAstitch Designer saves projects in **`.nsd`** files ([1.4](01-04-files.en.md)). This page explains what is inside and why it is an open format.

## The embroidery's source

An `.nsd` file is the **source** of a design: the shapes, every object's stitch type and settings, the sewing order, the threads, the hoop, the fabric and the production data.

The stitches are not in the file: the program works them out again from the settings. A machine file (DST, PES…) holds only the stitches and is a result. The `.nsd` is what you edit.

## Open

- The specification is public, under CC BY 4.0: anyone can read it and write a program that opens and saves `.nsd` files.
- A public schema (JSON Schema) says exactly when a file is valid. The schema and the sample code are under the MIT licence: they can be used in closed-source programs too.
- The format belongs to no single program. NOVAstitch Designer is its reference implementation; decisions are made by an open group.

The specification, schema and examples are at [github.com/effepol/nsd-format](https://github.com/effepol/nsd-format).

## Readable

- It is JSON text (UTF-8), indented: open it in a text editor and you can follow it.
- Lengths are in millimetres, angles in degrees.
- Numbers have at most 6 decimals: `11.4`, not `11.399999999999999`.
- The origin is the top-left corner of the hoop; y grows downwards, as in SVG.

## What it holds

| Field | What it says |
|---|---|
| `objects` | The design's objects, **in sewing order**: the first is sewn first |
| `threads` | The threads |
| `hoop` | The hoop: name, width, height, shape. A rectangular hoop can have rounded corners, and that is saved in the file too |
| `fabric` | The kind of fabric |
| `machine` | The machine values the engine uses: stitch limits, trim distance, locks, speed, cutter |
| `options` | Engine options for the whole design |
| `name`, `references` | The title and the reference pictures |
| `nova` | The format version and the program that wrote the file. In an optimised design, also the design before and the fabric it was optimised for (`nova.optimizations`): **De-optimise** and the **Fabric changed** notice use them ([8.9](08-09-after-optimise.en.md)). The guides dragged out of the rulers (`nova.guides`, [2.5](02-05-guides.en.md)): they are the program's data, never in the embroidery file |

### Satin corners

The style of a satin's corners ([5.4](05-04-corners.en.md)) is written in two places:

- `stitch.cornerStyle` (`normal`, `mitred`, `capped`, `overlap`) is the style of all the satin's sharp corners;
- `corner` on a node gives one corner a different style, or `free` when the corner's lines have been made editable. The node is the one nearest to the corner's inner vertex: on the satin or, in a **Split and direct** group, on the shape the group is made from.

The engine does not read these fields: corners are sewn from their lines. They tell the program which style to show and which lines it may make again.

### Objects with no stitches

An object with `stitch: {"type": "none"}` is shown and not sewn. This is how the paths of an imported SVG come in ([1.4](01-04-files.en.md#vector-artwork-svg)), and the guides made with **No stitches (guide)**. Every object, even with no stitches, has its thread.

### Preset files

The specification also provides for `.nsd` files that hold **presets** instead of a design: named settings to save and share. The `content` field says so, with the value `"presets"`. The specification's types are stitch (`stitch`), variety (`variety`), Optimise settings (`optimizer`), hoop (`hoop`), fabric (`fabric`) and thread chart (`threadChart`). A preset file has empty `threads` and `objects`, so an older program opens it as an empty design.

In the program:

- **Base presets.** The program has its own hoops (from the hoop list and from the machines), its own varieties and carvings, and its own thread charts, written as `.nsd` presets. They cannot be changed: to make your own version, open a copy.
- **Your presets.** The Frame Creator ([1.5](01-05-frame-creator.en.md)), the Variety Creator ([4.11](04-11-variety-creator.en.md)) and the Thread Creator save hoops, varieties and thread charts as preset files, in the `preset` folder of the program's data (in the web version, in the browser's storage). A preset file you were given opens with **Open a file…** in the creator's **Open** step.
- **In the design.** A saved design carries a copy of the presets of yours that it uses, in the version it uses, so that another computer has them too. The stitches do not depend on the copies: the values are written in the design, and opening it adds nothing to your presets.
- **Opened from the File menu.** If you open a preset file with **File ▸ Open…** or drop it on the window, the program does not open it as a design: it asks which presets to install, in the **Install presets** window ([1.4](01-04-files.en.md#a-preset-file)). The open design does not change.

### Font files

A `.nsd` file can also hold a **font** for lettering: the `content` field is `"font"`, and the font is in the `font` field, with `threads` and `objects` empty. The font has an identifier that never changes (`id`), a revision that grows at every change (`rev`), the name, the height of the capitals and the letters, with their paths already computed. It can also have the description, the keywords, the font the letters were drawn from (`original`, never its outlines) and the **Don't optimize** choice (`noOptimize`, [7.3](07-03-font-creator.en.md#step-1-set-up)). The file says who made it and under which licence (`author`, `license`). It does not hold the outlines the letters were drawn over. The Font Creator exports it ([7.3](07-03-font-creator.en.md#sharing)); when you open it, the program installs it in the **FONT** folder. Lettering in a design names the font by its identifier.

## Editable by other programs

The specification asks this: a program that reads an `.nsd` and finds a field it does not know does not stop: it keeps it as it is and writes it back unchanged when it saves. A program that adds data of its own puts it under a name that starts with a reversed domain of its own (for example `com.example.sequins`), so it does not get in the way of others. This data goes in an `ext` field: the design's (`nova.ext`), each object's (`objects[].nova.ext`) and the font's (`font.ext`).

## Versions

Every file says which version of the format it is written in. A file written by a newer version opens read-only, because writing it back could lose data: see [1.4](01-04-files.en.md).

## Common mistakes

- **Handing over only the DST.** The DST holds only the stitches: the shapes and settings are in the `.nsd`. Always keep the `.nsd`.
- **Editing an `.nsd` by hand and breaking it.** If you change the text, the file must stay valid against the schema. Work on a copy.
