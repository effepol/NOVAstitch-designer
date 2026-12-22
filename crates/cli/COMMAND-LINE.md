# Command line

NOVAstitch Designer includes a small command-line tool, `novastitch`, that uses the same stitch engine as the editor (Filum's `filum` command, renamed). It's handy for converting a folder of files, checking designs in a script, or digitizing in bulk.

## Install

Build it from the repository (see [Building from source](Building-from-Source.md)):

```bash
cargo build -p filum-cli --release
# the program is target/release/novastitch
```

Or run it straight through Cargo: `cargo run -p filum-cli -- <command>`.

A plain build has every command but `font crea`, which needs the Font Creator inside the program. To build it in, make the Font Creator's bundle first and name its folder in `NOVASTITCH_FONT_CREA`:

```bash
npm ci && npm --prefix ui ci
npm run wasm
node ui/src/nova/font-creator/headless/build.mjs --out target/font-crea
NOVASTITCH_FONT_CREA=$PWD/target/font-crea cargo build -p filum-cli --release
```

The `novastitch` of the `cli-v…` releases is built this way.

## Commands

```text
novastitch convert <in> <out>
novastitch info <file>
novastitch optimize <in> <out>
novastitch digitize <image> <out> [--colors N] [--width MM]
novastitch formats
novastitch mcp
novastitch font crea --sorgente <font.ttf|font.otf|folder of .svg> [--specifiche <file.json>] --uscita <folder> [--rigoroso] [--json] [--lingua it|en]
```

The file extension decides the format, both for reading and for writing.

### convert

Converts between any formats NOVAstitch Designer can read and write. Projects (`.nsd`, `.filum`) are read, not written: open and save them in the editor, which keeps every field. For example:

```bash
novastitch convert design.svg design.pes        # Ink/Stitch SVG → Brother PES
novastitch convert logo.dst logo.svg        # machine file → Ink/Stitch SVG
novastitch convert stemma.nsd stemma.dst    # project → machine file
```

### info

Prints the size, stitch count, colours, trims, jumps, thread use and running time:

```text
$ novastitch info cactus.pes
Design      cactus
Objects     7
Size        60.4 × 68.6 mm
Stitches    10394
Colours     7 (6 changes)
Trims       9   Jumps 9
Thread      52.0 m top + 33.8 m bobbin
Run time    15m 06s @ 800 spm
   1. Beige                #efe3b9    4871 st  24.4 m
   2. Leaf Green           #66ba49    1951 st  9.8 m
   3. Tangerine            #fe9e32    1350 st  6.8 m
   …
```

The thread names here are Brother's: by default a PES file stores its colours as entries of Brother's thread table, which every Brother machine reads (see *PES version* in [Export and print](Export-and-Print.md)).

> **Where did my colours go?** Some formats, such as DST, store only the stitches and the colour changes, not the thread colours. `info` on a DST file shows placeholder colours. Use PES, JEF, VP3 or a `.nsd` project to keep the real threads.

### optimize

Reorders the objects for fewer colour changes and less travel, without changing which object sits on top, then saves the result:

```text
$ novastitch optimize cactus.pes cactus-optimised.pes
colour changes 6 → 5, travel 131 → 202 mm
```

Colour changes cost far more time than a few centimetres of travel, so the optimiser trades one for the other when it has to.

### digitize

Auto-digitizes a picture with the default settings:

```text
$ novastitch digitize cactus.png cactus.pes --colors 6 --width 80
Design      Digitized
Objects     11
Size        60.4 × 68.6 mm
Stitches    10439
Colours     7 (6 changes)
…
```

- `--colors N` sets the number of thread colours to reduce the picture to.
- `--width MM` sets the width of the result in millimetres.

The hoop is sized to fit the design. For presets, line art, AI helpers or cross stitch, use the digitizer in the editor ([Auto-digitize](Auto-Digitize.md)).

### mcp

<!-- NOVAstitch module p: the assistant -->
The server an assistant app starts to work on the design open in NOVAstitch Designer (an MCP server: Claude for desktop, Claude Code, opencode, Gemini CLI and other apps that speak MCP). You don't run it yourself: you tell the app the command, and the app starts it and talks to it on stdin and stdout.

It does nothing to a design by itself. Every action goes to NOVAstitch Designer, which must be open on the same computer with the assistant switched on (Preferences ▸ Assisted). With the program closed, or the switch off, the actions do nothing and say so. Every change is one step you can undo (Ctrl Z), and a refused action changes nothing.

The instructions for the model are your files in the `ASSISTENTE` folder of the program's data folder (`manuale-modelli.md`, the manual for models, and `regole-digitalizzatore.md`, the digitizer's rules). They are read from the disk on every request, so you can edit them while the app is running.

For example, in Claude Code:

```bash
claude mcp add novastitch -- novastitch mcp
```

and in Claude for desktop, in its `claude_desktop_config.json`:

```json
{ "mcpServers": { "novastitch": { "command": "novastitch", "args": ["mcp"] } } }
```

Use the full path of `novastitch` if it is not on your `PATH`.

### formats

Lists every format, with whether it can be read, written, or both:

```text
$ novastitch formats
dst          Tajima Embroidery Format     read write
pes          Brother Embroidery Format    read write
jef          Janome Embroidery Format     read write
…
```

### font crea

Makes an embroidery font as the Font Creator does: from a TrueType or OpenType font, or from a folder of SVG outlines (one file per character, named after it), it writes the font folder (`font.json`, `ltr.svg`, `rtl.svg` when asked, `preview.png`, `LICENSE`) into `--uscita`, with `rapporto.txt`, the report, beside them. The report is printed too.

```bash
novastitch font crea --sorgente Prova.ttf --specifiche prova.json --uscita fonts/prova
```

- `--specifiche` is a JSON file with the font's choices: its name, cap height, characters, stitch, licence and, letter by letter, the cuts, direction lines, start and end of *Split and direct*. What it leaves out takes the Font Creator's own values, each one listed in the report. The format is described in `ui/src/nova/font-creator/headless/crea.ts` (`Specifiche`, `SpecLettera`).
- A letter that can't be split cleanly is left *to do* (its outline kept) and the font is written all the same.
- Exit code: 0 done; 1 error (the source or the specifications can't be read, no licence, the folder can't be written: nothing written); with `--rigoroso`, 2 when the report has warnings.
- `--json` also writes `rapporto.json` and prints it instead of the text; `--lingua` chooses the report's language (Italian by default).

`font crea` needs [Node.js](https://nodejs.org) 20 or newer: `node` on the `PATH`, or the program named in `NOVASTITCH_NODE`. The other commands don't use Node.

## Batch example

Convert every PES file in a folder to DST:

```bash
for f in *.pes; do novastitch convert "$f" "${f%.pes}.dst"; done
```
