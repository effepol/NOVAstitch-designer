# 7.2 Lettering tools

A lettering made with the **Lettering** tool ([7.1](07-01-text.en.md)) has more commands: it can be put on a path, its font can be changed or a new one imported, a file can be made for each name of a list, and it can be turned into ordinary shapes. This page explains them one by one.

## Where the commands are

| Command | Where |
|---|---|
| **Text on path** | Context bar, with a lettering and a line selected; or **Tools ▸ Text on path** |
| **Fonts** window | The font button, in the context bar or in the **Properties** panel (**Font** row); or **Tools ▸ Embroidery fonts** |
| **Insert sample sheet**, **Edit font info…** | **Properties** panel, **Font** section (embroidery fonts only) |
| **Batch lettering** | **Properties** panel, **Batch lettering** section; or **Tools ▸ Batch lettering**, with a lettering selected |
| **Convert to shapes** | **Properties** panel, at the bottom |

## Text on path

Puts the lettering along a line: an arc drawn with the **Pen**, a wave, the edge of a shape.

### Step by step

1. Draw the line, for example with the **Pen** ([3.2](03-02-pen.en.md)).
2. With **Select**, click the lettering, then hold `Shift` and click the line.
3. In the context bar click **Text on path** («Lay the lettering along the selected line»).

The lettering follows the line. The line becomes the lettering's guide: it is no longer an object of the design and is not stitched. It is all one `Ctrl+Z` step.

If the selection is not right, the program says: «Select a lettering and a line».

### The options

With the lettering selected, the **On a path** section appears in the **Properties** panel:

| Option | What it does | At the start | Values |
|---|---|---|---|
| **Place** | «Where the text sits along the path» | **Centre** | **Start**, **Centre**, **End**, **Stretch** |
| **Side** | «Letters on top of the path, or below it (the path read backwards)» | **Above** | **Above**, **Below** |

**Off the path** takes the lettering off the line: «Back to straight text at the anchor». The line does not come back.

While the lettering is on a path, the **Arc** does not count. If you move or enlarge the lettering, the guide line moves with it.

## The Fonts window

It opens with the font button.

![The Fonts window on the embroidery fonts, with its parts numbered](images/07-02-finestra-font.en.png)

1. **Embroidery fonts** (the 26 included ones are in [7.5](07-05-included-fonts.en.md)), **Outline fonts** (Nunito, Bebas Neue, Pacifico and the ones you import, stitched as fill, satin edge, fill + edge or outline) and **System fonts** (the computer's; if the program cannot list them it says so).
2. Whose they are: **Mine**, **Included**, **All**. Until you choose one, the window shows yours, if you have any.
3. **Search fonts**: in the name, the description and the keywords.
4. The groups, with how many fonts each has; an empty group does not show. If the fonts have keywords, they are filters underneath: one group or one keyword at a time.
5. A card: a word stitched with the font («Anna» if the font names none), name, description, height and glyphs. The amber dot says the lower-case keys give something else; a «Non-commercial licence» is written. **Click a font** to give it to the selected lettering: between embroidery fonts the proportion to the font's size stays, within the new font's range.
6. **Import TTF / OTF…** (to the **Outline fonts**), **Import Ink/Stitch font…** (a folder with font.json and the font's Inkscape files), **Letters to font…** (a folder of embroidery files, one letter each, with the letter at the end of the name: Font_A.pes, Font_B.pes …). The imported font goes straight to the selected lettering.

If the text has a character the font does not have, «Warning: character not in this font: …» appears: that character is not stitched; the notice stops nothing.

## The Font section

With a lettering in an embroidery font, the **Properties** panel has the **Font** section, closed at the start. It gives the font's name, how many glyphs it has, the height it is made for («mm at 100 %»), the directions and whether it is not reversible.

| Option | What it does | At the start | Values |
|---|---|---|---|
| **Sample width** | The width of the lines of the sample sheet | 180 mm | 20 to 1000 mm |

- **Insert sample sheet**: «Every glyph of the font as a new lettering at this size, to check the letters, spacing and kerning». The sheet is an ordinary lettering, at the top of the hoop.
- **Edit font info…**: opens the **Font info** window. For a font included with the program the button says **Edit a copy…**: «Bundled fonts are read-only: edit an installed copy (this lettering switches to it)».

### The Font info window

On the left four tabs, on the right the **Preview** with the letter pairs you type:

- **Info**: name, description, licence, **Keywords** (the filters of the **Fonts** window), the font it is based on;
- **Settings**: **Size** (the cap height at 100 %), **Min scale** and **Max scale**, directions, letter case, **Default glyph** (for the letters the font does not have);
- **Spacing** (it opens here): **Line height**, the space, the **Advance** of each glyph, in px, the font's units;
- **Kerning**: type two letters and click **Add pair**; positive moves closer, negative further away.

At the bottom **Export font.json…**, **Remove font** (after a question: the letterings that use it can no longer be edited as text), **Cancel** and **Apply**, which saves and redoes every lettering that uses the font.

## Batch lettering

Makes **one embroidery file for each text** of a list: names, numbers, teams. Each text takes the place of the selected lettering, with its font, height, spacing, colours and path; the rest of the design stays the same in every file.

The **Batch lettering** section of the **Properties** panel is closed at the start.

| Option | What it does | At the start | Values |
|---|---|---|---|
| The texts box | The texts, one per line | empty | |
| **Separator** | «What separates the texts.» With a separator other than a new line, type `\n` for a line break inside a text | **New line** | **New line**, **Semicolon ;**, **Comma ,**, **Bar \|** |
| **Formats** | The file formats: every text is exported in each. Click a format to choose or remove it; **More…** adds others | the format of the last export; PES the first time | PES, DST, JEF, EXP, VP3, XXX, SVG and the others |

The button below says how many files it will make: **Export 3 files as ZIP**. The files go into a single ZIP archive and are named as in Ink/Stitch: «000-Anna.pes, 001-Ben.pes …». The program remembers the texts, the separator and the formats.

## Convert to shapes

The **Convert to shapes** button, at the bottom of the **Properties** panel: «Turn into ordinary shapes (no longer editable as text)». The letters stay as they are, with their stitches, but become ordinary objects: you can change their nodes with **Edit nodes** ([3.4](03-04-nodes.en.md)) and their stitches one shape at a time. The text can no longer be changed. To go back use `Ctrl+Z`.

## Lettering from other files

- When you open or import an SVG ([1.4](01-04-files.en.md#vector-artwork-svg)), its texts become editable letterings, in the last font used, with the height and colour from the file.

## Example: three names on an arc

1. Draw an arc with the **Pen**.
2. Press `T`, click near the arc, type `Anna` and press `Esc`.
3. Hold `Shift` and click the arc: the lettering and the arc are selected.
4. Click **Text on path** in the context bar.
5. Click the lettering. In the **Properties** panel open **Batch lettering** and type `Anna`, `Ben`, `Cleo`, one per line.
6. In **Formats** leave only **PES** and click **Export 3 files as ZIP**.

## Common mistakes

- **«I can't see the Text on path button».** It appears only with a lettering **and** a line selected together: add the line with `Shift`+click.
- **«The line has disappeared».** It has become the lettering's guide and is not stitched. With **Off the path** the lettering goes back to straight, but the line does not: use `Ctrl+Z`.
- **«The letters are below the line, upside down».** **Side** is **Below**: choose **Above**.
- **«A letter is missing and a notice appears».** The font does not have that character: change font, or write the character another way. With Polsino, use the lower-case key for the letter with the dot ([7.5](07-05-included-fonts.en.md#polsino)).
- **«I can't see the Font section».** It is there only for embroidery fonts.
- **«After Convert to shapes I can no longer change the text».** That is intended: use `Ctrl+Z`, or make the lettering again.
- **«I removed a font and the letterings can no longer be edited».** The letterings that used it can no longer be edited as text.
