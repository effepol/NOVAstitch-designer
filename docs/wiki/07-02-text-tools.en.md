# 7.2 Lettering tools

A lettering made with the **Lettering** tool ([7.1](07-01-text.en.md)) has more commands: it can be put on a path, its font can be changed or a new one imported, a file can be made for each name of a list, and it can be turned into ordinary shapes. This page explains them one by one.

## Text on path

Puts the lettering along a line: an arc drawn with the **Pen**, a wave, the edge of a shape.

### Step by step

1. Draw the line, for example with the **Pen** ([3.2](03-02-pen.en.md)).
2. With **Select**, click the lettering, then hold `Shift` and click the line.
3. In the context bar click **Text on path** («Lay the lettering along the selected line»).

The lettering follows the line. The line becomes the lettering's guide: it is no longer an object of the design and is not stitched. It is all one `Ctrl+Z` step.

If the selection is not right, the program says: «Select a lettering and a line».

### The options

In the **On a path** section of the **Properties** panel: **Place** (**Start**, **Centre**, **End**, **Stretch**; **Centre** at the start) and **Side** (**Above** or **Below**, the path read backwards). **Off the path** takes the lettering back to straight, but the line does not come back. On a path the **Arc** does not count.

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

- **Insert sample sheet**: every glyph of the font as a new lettering, in lines as wide as the **Sample width** (180 mm at the start), to check the letters, spacing and kerning.
- **Edit font info…**: opens the **Font info** window. For a font included with the program the button says **Edit a copy…**: «Bundled fonts are read-only: edit an installed copy (this lettering switches to it)».

### The Font info window

On the left four tabs, on the right the **Preview** with the letter pairs you type:

**Info** (name, description, licence, **Keywords**), **Settings** (**Size**, scale, directions, **Default glyph**), **Spacing** (it opens here) and **Kerning** (two letters and **Add pair**; positive moves closer, negative further away).

At the bottom **Export font.json…**, **Remove font** (after a question: the letterings that use it can no longer be edited as text), **Cancel** and **Apply**, which saves and redoes every lettering that uses the font.

## Batch lettering

Makes **one embroidery file for each text** of a list: names, numbers, teams. Each text takes the place of the selected lettering, with its font, height, spacing, colours and path; the rest of the design stays the same in every file.

In the **Batch lettering** section of the **Properties** panel type the texts, one per line (or with the **Separator** you choose; then `\n` breaks a line inside a text), and choose the **Formats**. **Export 3 files as ZIP** makes an archive with the files «000-Anna.pes, 001-Ben.pes …».

## Convert to shapes

The **Convert to shapes** button, at the bottom of the **Properties** panel: «Turn into ordinary shapes (no longer editable as text)». The letters stay as they are, with their stitches, but become ordinary objects: you can change their nodes with **Edit nodes** ([3.4](03-04-nodes.en.md)) and their stitches one shape at a time. The text can no longer be changed. To go back use `Ctrl+Z`.

## Lettering from other files

- When you open or import an SVG ([1.4](01-04-files.en.md#vector-artwork-svg)), its texts become editable letterings, in the last font used, with the height and colour from the file.

## Example: three names on an arc

![«Anna» on the arc, with the Batch lettering section](images/07-02-esempio-tre-nomi.en.png)

1. Draw an arc with the **Pen**.
2. Press `T`, click near the arc, type `Anna` and press `Esc`.
3. Hold `Shift` and click the arc: the lettering and the arc are selected.
4. Click **Text on path** in the context bar.
5. Click the lettering. In the **Properties** panel open **Batch lettering** and type `Anna`, `Ben`, `Cleo`, one per line.
6. In **Formats** leave only **PES** and click **Export 3 files as ZIP**.

## Common mistakes

- **«I can't see the Text on path button».** It appears only with a lettering **and** a line selected together: add the line with `Shift`+click.
- **«A letter is missing and a notice appears».** The font does not have that character: change font, or write the character another way. With Polsino, use the lower-case key for the letter with the dot ([7.5](07-05-included-fonts.en.md#polsino)).
- **«I removed a font and the letterings can no longer be edited».** The letterings that used it can no longer be edited as text.
