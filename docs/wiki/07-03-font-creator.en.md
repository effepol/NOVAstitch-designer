# 7.3 The Font Creator

<a id="font-creator"></a>

## What it is

The **Font Creator** is for making an embroidery font of your own: letters punched by hand, one by one, with the usual tools. When you save it, the font appears at once in the **Fonts** window of the **Lettering** tool, among the **Embroidery fonts** ([7.2](07-02-text-tools.en.md#the-fonts-window)), and is used like the others, without restarting the program.

The work is split into five steps, plus a starting one:

| Step | What you do |
|---|---|
| **0 Opening** | Start a new font or go on with one already saved |
| **1 Set up** | Name, licence, font height and guides |
| **2 Outlines** | Optional: load the outlines of the letters to trace |
| **3 Letters** | Punch the letters, one cell at a time |
| **4 Spacing and test** | Optional: the space between letters, a sample text, the test sheet to sew |
| **5 Check and save** | The font's checks, saving, the files to share, the right-to-left version |

The font is saved in the program installed on the computer: the version that runs in the browser has no fonts folder.

### Entering and leaving

You enter with **Tools ▸ Font Creator…**, or with the **Font Creator** icon at the foot of the toolbar, in the corner above the bottom bar ([1.2](01-02-workspace.en.md#5-the-toolbar)); the icon stays highlighted while you are in the Font Creator. The program switches to a separate way of working, made for drawing letters:

- the design you were working on is put aside, untouched, with its `Ctrl+Z` history and its file. The canvas stays empty until you open a letter;
- the Font Creator panel opens on the left;
- under the top bar a **red bar** appears, and stays as long as you are in the Font Creator: it is the sign that what you do on the canvas goes into the font, not into your design.

![The Font Creator's red bar](images/07-03-barra.en.png)

In the red bar, from the left, there is the font's name, with «unsaved changes» if there are any; then the five steps, which open with a click (see below); on the right **Exit**. Before you open or start a font, the bar only says «Font Creator» and has **Exit**.

**Exit** is the only way out. It puts the open letter back into the font and brings your design back on the canvas as it was, saved or not; the red bar, the cell's guides and outline, the case and the test line (step 3) disappear, and the panel closes. If the font has unsaved changes, the bar first asks what to do:

| Choice | What happens |
|---|---|
| **Save** | It saves the font, then leaves. If the font cannot be saved (for example it has no name), it does not leave and the panel says why |
| **Don't save** | It leaves without saving the font |
| **Cancel** | It leaves everything as it was: you stay in the Font Creator, with the letter open |

Opening another panel or choosing another tool does not take you out: the red bar stays and the letter stays open. The **Sequence** panel too, which you need for the letter's start and end, opens without leaving. If you enter again with the font still open, you find the step you were at.

### Saving with Ctrl+S

In the Font Creator, `Ctrl+S` (like **File ▸ Save** and the save button in the top bar) saves the font, not the design put aside. **Save as…** (`Ctrl+Shift+S`) also saves the font, with its own name, without asking for another one: the font's name is changed in step 1. After saving you stay where you were, with the letter open, and the top bar says «Saved». A font without a name or without a licence is not saved: the panel says what is missing.

After **Exit**, `Ctrl+S` and `Ctrl+Shift+S` save your design again.

### The steps

With a font open, steps 1 to 5 are in the red bar; the open one is white. The steps are a track, not a duty: a click opens any step. The panel shows the open step: its title, a line on what to do, its commands and, at the bottom, **Back** and **Next**, which go to the previous and the next step. A step gets the ✓ mark when the font shows it done:

| Step | It has the ✓ when |
|---|---|
| 1 Set up | the font has a name and a licence |
| 2 Outlines | at least one letter has an outline loaded |
| 3 Letters | every required cell has something in it (the signs are optional) |
| 4 Spacing and test | a letter has its margins moved or a pair has its distance changed |
| 5 Check and save | the font is saved and has not changed since |

The **?** beside the step's title opens this page of the manual. For every saved font, the program remembers the step you were at: opening the font again, even after closing the program, takes you back there.

### Step 0: Opening

It is the first screen when no font is open. **New font** starts an empty font and goes to step 1. Below are the fonts already saved in the fonts folder: a click opens one again. If the open font has unsaved changes, the program first asks whether to leave them.

![Step 0 of the Font Creator](images/07-03-apertura.en.png)

<a id="tappa-imposta"></a>

## Step 1: Set up

Here the font gets its name, its licence and its height.

- **The name** is also the name of the folder the font is saved in. Without a name the font is not saved.
- **The licence** tells whoever receives the font what they may do with it. Without a licence the font is not saved. The field offers the licences most used for fonts (SIL Open Font License, CC0, CC BY, CC BY-SA, public domain), but you can write another one.
- **I am not the author of the outlines**: turn it on when the letters trace a font made by someone else. A font made from someone else's TTF inherits its licence: write that one, and the name of the original font, which becomes required. The program also saves the original font in the licence file.
- **The description** and **the keywords**, separated by commas, help find the font in the **Fonts** window, which searches them.
- **Don't optimise**: «The letters are sewn as you drew them, trims included». It turns on by itself when at least one letter in three is filled; you can turn it on and off, and the choice is saved with the font. On, there is a trim after every letter, and a lettering made with the font is born **Don't optimise** ([8.4](08-04-organize.en.md#the-lock-with-three-states)). Off, no trim is written after the letters: the lettering and Optimise decide.

Under **Advanced** are the measures that matter when the font is used:

| Option | What it is for |
|---|---|
| **Line spacing** | The distance between one line and the next in a lettering of several lines |
| **Width of the space** | How wide the space between two words is |
| **Capitals and lower case** | If the font has only capitals or only lower case, the text typed is converted by itself |
| **Character for missing ones** | The letter sewn in place of one the font does not have |
| **Lines back and forth** | In a lettering of several lines, a line may be sewn from right to left to shorten the jumps |

Below the options the program says how far the font can be shrunk or enlarged in lettering. It works it out from the letters' satin columns: the narrowest must not go under 1 mm, the widest must not go over 7 mm (see step 3).

### The guides

**Cap height** is the height you punch at, not the one the font will be sewn at: in lettering you enlarge or shrink it, within the limits the program has worked out. At first it is 15 mm.

The other guides (x-height, ascenders and descenders, the tail of the Q, how far round letters overshoot above and below, the thickness of stems and thin strokes, the margin at the sides of the letters) start from measures taken on a classic typeface and follow the cap height in proportion. A guide you move by hand keeps its value and has the ✎ mark; **Reset** makes it follow the height again. Two guides never change: **Narrowest stem** (1.0 mm) and **Widest satin** (7.0 mm), because they are limits of the thread, not of the drawing.

A font lower than 5 mm reads badly once embroidered: the check in step 5 says so.

![Step 1: name, licence and guides](images/07-03-imposta.en.png)

<a id="tappa-contorni"></a>

## Step 2: Outlines

An optional step: load the outlines of the letters of a font to trace. **The outlines are only a reference**: they show dashed in the letter's cell, but they are not sewn and not exported. The program does not turn them into stitches: you punch the letters in step 3.

**Load outlines…** takes:

- **SVG**: one file per letter, with the letter in the name (A.svg), or a single file with the letters in groups, each named after its letter (in the group's name or in its id: «A», «GlyphLayer-A», «u0041»). The groups in which the program recognizes no letter go into the **Groups to assign** list: for each one, you choose the cell.
- **TTF or OTF**: the program shows the font's characters; you tick those to load (at first the ones of the cells still empty are ticked).
- **One embroidery file per letter** (PES, DST, JEF…), with the letter at the end of the name (Font_A.pes).

The outlines are resized to the cap height chosen in step 1. If an SVG holds clones or effects, the program turns them into plain paths; gradients it leaves out, because an outline has no colour. In all three cases it says so.

If the outlines are not yours, turn on **I am not the author of these outlines** before loading them: the font is marked so, and if the TTF gives its name and its licence the program writes them in step 1. Check the licence before saving.

![Step 2: a TTF and the characters to load](images/07-03-contorni.en.png)

<a id="tappa-lettere"></a>

## Step 3: Letters

This is where you punch. In this step the canvas has the character **case** above it and the **test line** below it: they sit outside the canvas, which gets shorter by their height, and in the other steps they are not there. Until you open a letter, the panel only says to pick one in the case.

![Step 3: the case, an open letter, the test line](images/07-03-banco.en.png)

### The case

The case shows one group of characters at a time; the tabs at the top change the group: master letters, capitals, lower case, digits, accented (à è é ì ò ù) and signs (`,` `.` `:` `;` `!` `?` `'` `"` `=` `@` `$` `&` `€` `(` `)` `-` `%` `#` `£`). Each tab says how many letters of the group are done, for example «Capitals 6/26». The signs are optional: an empty cell of theirs is no problem.

Each cell shows the letter small, and its colour says how far the letter is: white to do, light orange in progress, light green done. The letter becomes «in progress» by itself as soon as you draw something in it; «done» you mark yourself, with the three state buttons in the box of the open letter. An orange border means the letter has a warning from the checks (see step 5): hover over the cell to read it. The red border marks the open letter.

**Start with the master letters** (A, H, M, G, o, a, p): they give shape and measures to all the others. They are the case's first tab, and a small red star marks them until they are done.

### The test line

Below the canvas, the test line sets a text with the font's letters, as the **Lettering** tool will set it, with each letter's space and the pairs adjusted in step 4, and it is drawn again as you punch. At first the text is «AVATAR HOHO noon»; in the field on the left write the one you want.

Done letters are black, those in progress grey. A letter not punched yet is dashed: its outline loaded in step 2, if there is one, otherwise a rectangle that keeps its place. The line shows the shape of the objects, not the stitches: the text with the real stitches and the sheet to sew are in step 4.

### The open letter

A click on a cell of the case opens the letter on the canvas; the case and the test line stay. The cell works as the hoop, with the guides, the loaded outline (dashed) and two red lines at the sides: they are the letter's margins (see step 4). None of these is part of the embroidery. Punch with all the program's tools:

- **satin columns** for stems and strokes ([5.1](05-01-satin-column.en.md), [5.2](05-02-two-rails.en.md));
- **serifs separate from the stem** and sewn in another direction, so that they show;
- **the start and the end** of the letter, with the **Sequence** panel ([8.2](08-02-start-end.en.md)): the thread arrives there from the letter before and leaves for the letter after.

While the letter is open, the **Issues** panel ([10.1](10-01-issues.en.md)) shows its warnings: a click goes to the object.

**Satin columns between 1 and 7 mm.** In a column narrower than 1 mm the stitch does not cover the fabric; in one wider than 7 mm the threads are long, they loosen and snag. The program measures how wide each column is along its length, not counting the tips that taper, and its widest point: from these measures it works out how far the font can be shrunk or enlarged in lettering.

**The 3D effect (foam).** A letter with foam ([6.2](06-02-foam.en.md)) sews well in NOVAstitch, but the font can no longer be used in Ink/Stitch, which does not read foam.

How to draw letters so that they sew cleanly: [7.4](07-04-letters-that-sew.en.md).

### The tools of the open letter

In the box of the open letter:

- **Apply to all**: the settings of the open letter (density, compensation, underlay, minimum stitch length: you tick which) go to the other letters, per stitch type. It is above all for the underlay: if one letter has an underlay different from the others, the sewn text is not even. What you retouched by hand on a letter stays as it is, and the program says which letters it left.
- **Compose accent**, in the accented letters: it copies the base letter (for «è», the «e») and adds the sign as an object of its own, a short slanted satin column, which you move by hand where it belongs. The base letter must be done first.
- **Trim between pieces**: the program puts no trims in letters. If a letter is made of separate pieces (the «i» with its dot), it says so and offers a trim after each piece but the last.
- **Start of the letter** and **End of the letter**: a point set on the letter counts as **Set by me** and stays. With **Automatic** the program picks the point nearest to the letters beside, without leaving thread in sight. It counts for the files to share. **Set by me** can be chosen only when the letter has the point: you set it from the **Sequence** panel.
- **Version**, if the font has the right-to-left version (step 5): it switches between the two versions of the same letter.

### Join guides

They are for joined scripts. In the open letter, if it is a lowercase letter, there is the **Join guides** part. The switch puts the guides in the font or takes them out. The guides say where the stroke of the letter before arrives and where the one to the next letter leaves. They are the same for the whole font and change no stitch.

- **Arrives** and **Leaves**: two blue marks on the margin lines, with three numbers each. **Height** and **Thickness** are in parts of the x-height, from the baseline; **Angle** is in degrees, positive when the stroke rises to the right. A mark can also be dragged up and down in the cell, and it changes for every lowercase letter.
- **High join**: a third mark, with **Add the high join**. The letters ending high leave from there, and after them the letter takes its «.alto» form. The panel says which letters end high, if the font says so.
- **Brush script**: the arriving stroke changes with the letter. The **Arrives** mark is only an indication, and **Check the font** looks at the leaving stroke only.
- **Neighbours**: one letter **before** and one **after**, in transparency, at their distance.
- **Show the marks**: turns the marks in the cell on and off.

Under the marks the panel writes where the open letter's stroke arrives and leaves, with thickness and degrees, next to those of the mark. In the cell the real stroke is grey; it turns orange when it makes an elbow, that is when its degrees and the mark's differ by 5° or more.

**Check the font** reports the letter whose stroke arrives or leaves outside the mark's band, that is its height plus or minus half the thickness: «the stroke leaves at … of the x-height; the join mark is at … ± …». The angle is not checked: you only see it from the orange elbow.

If the guides written in the font can't be read, the panel says so; turning them on again puts the starting ones in their place.

**Close the letter**, at the bottom of the box, closes it: what you did stays in the font and the canvas is empty again. Your design stays aside until **Exit**.

![Step 3 in the window: the red bar, the panel, the case and the test line](images/07-03-lettere.en.png)

<a id="tappa-spazio"></a>

## Step 4: Spacing and test

An optional step: the space between letters, and trying the font before saving it.

### Each letter's space

The space a letter takes in the line is made by its **margins**, the two red lines in its cell: drag them to widen or narrow it. At first the margins are as wide as the **Side margin** guide.

### Pairs

Some pairs of letters look better closer than usual (AV, To, Ta…). In the **Sample text** you write a text; the program sets it with the letters already done and shows its pairs. Pick a pair and move it closer or farther, with the slider or with the field in millimetres; **Normal distance** puts it back. The pairs already adjusted stay listed below.

### Bring letters closer

**Bring closer** works out each letter's width and the pairs for the whole font: between two neighbouring letters at most a tenth of the capital height is left.

- The pairs you set by hand stay where they are. To redo those too, tick **Also redo the pairs set by hand**, with their number.
- At the end the panel says how many widths it changed and how many pairs it wrote. Some pairs are left wide on purpose, because closer there would be too little white: the panel lists them.
- In a joined script it moves only capitals and digits: the lower-case letters stay as they are.
- **Undo** puts everything back as it was.

Bring closer does not start in these cases, and the panel says why:
- the «H» or the «n» is not done yet;
- it is a medallion font: each letter sits in its medallion;
- the font is marked **Don't optimise**;
- the font is 75 mm and over: between one letter and the next there is a trim anyway;
- all the letters have the same width (a fixed-pitch font).

### Slant the font

**Slant the font** makes a new font, with the letters slanted and the same column width. The font you have open does not change.

1. Save the font first: opening the slanted one, unsaved changes would be lost.
2. **Name** holds the font's name followed by «Italic»: you can change it. If FONT already has a font with that name, the program tells you.
3. In **Degrees** choose the slant, from 5 to 20. It starts at 12.
4. Press **Make the slanted font**.

The program slants the letters, sews each one to check it, then redoes the spacing by itself, as with **Bring closer**. The new font is saved in FONT and opened; the upright one stays as it was. Below is the list of letters to look at, and a click opens one. The reasons are:
- width changed;
- two columns apart;
- part of the shape without thread;
- letter not checked, because the engine could not sew it.

If the font has serifs, always look at «S», «R» and «a». Where the serif is in the same column as the curve, these letters break, and the check does not always see it. Right-to-left letters are slanted the same way, but the check does not sew them: look at them by hand.

### Trying it

**Try it** sets a free text as the **Lettering** tool will set it, with the letters punched so far, and shows it with its shapes: satin columns, fills, lines.

### The test sheet

The **Test sheet** lines up all the letters done so far, to sew on a test fabric. Choose the hoop: if the letters do not all fit, the sheet is split into several parts, each inside the hoop's sewable area and never splitting a letter. Each part is an embroidery of its own: **Export the test sheet** saves one file per part, in the format chosen. A letter larger than the sewable area is left out, and the program says so.

![Step 4: pairs and trying the font](images/07-03-spazio.en.png)

<a id="tappa-salva"></a>

## Step 5: Check and save

### The checks

**Check the font** lists the font's problems. A click on a problem opens the letter and selects the object. They are all warnings: you can save anyway, even if the list is not empty.

| Warning | What it means |
|---|---|
| The font is lower than 5 mm | Letters embroidered this small read badly |
| A satin column under 1.0 mm | The stitch may not cover the fabric |
| A satin column over 7.0 mm | Long stitches, which loosen and snag |
| Underlay different from the other letters | The sewn text is not even; **Apply to all** makes it the same |
| An object with foam | The font cannot be used in Ink/Stitch |
| The closing lock on the tip of a column | On the tip the lock does not hold: end the letter in a wider place |
| A start or an end set by hand on a run between two pieces | The program cannot keep that point. The warning says: «the start set by hand is on a run between two pieces, not on a column: it can't be kept. Put it on a column, or let the program choose.» The same for the end |
| A letter equal to another | Perhaps it ended up in the wrong cell |
| Empty cells | Some required letters are missing (the signs are not) |

#### As the machine sews it

In the same window, the part **Stitching — as the machine sews it** sews each letter as the program sews it, at the font's smallest size and its largest, and a few rows of letters. It starts by itself when you open the checks; **Stop** stops and keeps what it has already looked at.

Each line has a mark: **Defect**, **Warning** or **Not looked at**. Thread in sight from 0.3 mm is a warning, from 3 mm a defect. A click on a line opens the letter, with the point in a red circle. The lines say, for example:
- more trims or jumps than are needed;
- a useless trim between columns that touch;
- pieces without stitches, or a piece not sewn for a part;
- thread in sight, also in the letter's hole;
- a stitch sticking out of the satin;
- in a row, a mark taken before the body of the letter without a trim.

At the end it says how many letters pass. Some things are not looked at, and the window says so: thread in sight in letters all in running stitch, where the thread is the letter; stitches sticking out in letters with a fill; rows of letters in fonts with capitals under 7 mm or from 75 mm up.

### Saving

**Save font**, or `Ctrl+S` ([see above](#saving-with-ctrls)), writes the font in the **FONT** folder, in the program's settings folder, one folder per font, with the font's name. Without a name or without a licence the program writes nothing and says what is missing. **Open the FONT folder** shows it in the computer's file manager.

The files are those of Ink/Stitch's fonts, so the font can be used there too: `font.json` (the measures and settings), `ltr.svg` (the letters), `rtl.svg` (the right-to-left version, if there is one), `preview.png` (the preview, with the font's name sewn) and `LICENSE` (the licence). When saving, the program puts on every object of the letters the protections of Ink/Stitch's fonts: a jump of at least 3 mm, a stitch of at least 0.5 mm, satin stitches at most 7 mm long (a shorter limit you chose stays), and a lock at the end of every letter, even when the next letter follows without a trim.

Every save also writes `font-work.nsd` beside them: the letters as you drew them, with the outlines. It is your work, and the Font Creator opens the font again from there. If the Ink/Stitch files were changed outside the program, the Font Creator opens those and says so. Your earlier work is not lost: at the next save it stays in the folder, in the file `font-work.old.nsd`.

Two things a save does not change:
- **The `LICENSE` file** already in the font's folder stays as it is, line by line: **Save**, **Export .nsd font** and **Export zip for Inkscape** keep it. If there is none, the program writes it from the licence of step 1; the one the program wrote follows the licence when you change it.
- **The width of each letter:** if, in a folder changed outside the program, a letter's width and its margins do not agree, the width written in the file holds. The letter stays where the file puts it.

The saved font is in the **Fonts** window of lettering at once. If you save it again, the next lettering uses the new version.

### Sharing

![Step 5 with the «Your work», «To share: NOVAstitch» and «To share: Ink/Stitch» boxes](images/07-03-condividi.en.png)

At the bottom of the step there are three boxes:

- **Your work**: the letters as you drew them, with the outlines. It is for you, to go on working. **Open the FONT folder** shows where they are.
- **To share: NOVAstitch**, with **Export .nsd font**: one file, for people who use NOVAstitch Designer. Each letter carries its path, already computed: lettering sews that one, with your starts and ends. Whoever presses **Optimise** computes everything again, the starts and ends set by hand too. Save the font first: the file is made from the saved font. It is only in the program installed on the computer.
- **To share: Ink/Stitch**, with **Export zip for Inkscape**: the font's folder for Ink/Stitch, with the paths already inside the letters and without the outlines. There is no way back from here to the clean letters: keep your work.

#### Start and end of the letters

In a font already made nearly every letter has a start point and an end point, and the program respects them. When the letters have these points, **Start and end of the letters** appears between the boxes, for the whole font:

- **Set by me**: the points stay where they are;
- **Automatic**: the program picks the points nearest to the letters beside, without leaving thread in sight.

If you did not choose those points, set **Automatic**: the program has more ways to hide the thread. Your points are not lost: **Set by me** puts them back. You can also choose letter by letter, in step 3 ([The tools of the open letter](#the-tools-of-the-open-letter)).

#### Computing the paths

Every export computes the path of every letter. The «Exporting the font…» window opens and shows how far it has got. The first time it can take from a few minutes to more than half an hour, depending on how many letters the font has. After that only the changed letters are computed again.

**Stop** stops everything. The program says: «Export stopped: no file was written. The letters already computed are kept: next time it goes on from there.»

#### The box at the end

After the export the **Font exported** box appears:

- «Letters with their path: …»;
- «Fine as they are, without a path of their own: …» and «In separate pieces, with the thread cut between them: …»: these letters need nothing;
- then, if there are any, the letters worth a look, each with a button that opens it in step 3:
  - «They would sew more cleanly with a column cut in two:»;
  - «The start or the end set by hand is on a run and is not kept:»;
  - «Some thread stays in sight, or a jump: redrawing the letter can improve it:».

Below, the box says: «The file is complete: these letters sew the normal way.»

#### Installing a .nsd font

![The Font to install window with a new font: name, letters, author and licence, Install and Cancel](images/07-03-installa.en.png)

To install a `.nsd` font, open it with **File ▸ Open…**, double-click the file, or drop it on the window. The **Font to install** window opens: the name, how many letters it has, the height of the capitals, the author and the licence. Nothing is installed without a click.

| The program finds | What you can do |
|---|---|
| A new font | **Install** or **Cancel** |
| The same font, identical | Nothing: «You already have this very font: there is nothing to install.» **Close** |
| The same font in another version, or another font with the same name | **Replace**, **Keep both** or **Cancel**. If you keep both, the new one takes another name |
| A font with the same name in your **FONT** folder | **Install**: yours is not touched, the new one is installed beside it with another name |

The installed font is in the lettering at once. The lettering already in your designs does not change by itself. Installing is only in the program installed on the computer.

If a design has lettering in a font you do not have, the program says: «The font of this lettering is not installed (code …): open its .nsd file to install it. The lettering sews as it is.» A font's `font-work.nsd` file is not installed: you open it from the Font Creator, with **Open font…**.

### The right-to-left version

For lettering from right to left, every letter must start from the side the thread arrives from, that is from the right. **Create the right-to-left version** makes it for all the letters:

- **the start and the end are mirrored** across the vertical line in the middle of the cell, between its two margins, and stay at the same height. If the letter is not at that point, the program looks for it on the same vertical in the opposite band: the letter is divided into three bands, the highest quarter, the lowest quarter and the middle, and it goes from top to bottom, from bottom to top, or from the middle to the nearer of the two. If the letter is not there either, it takes the letter's nearest point in its band;
- **the letter is sewn from the new start to the new end with no jumps and no trims**: a letter of satin columns is sewn like a **Split and direct** group ([5.3](05-03-split-direct.en.md#the-sewing-order)), reaching each branch with a hidden running stitch along its middle and covering it with the satin coming back. In a letter made of other things, the object with the start goes first, the one with the end last, and the others are sewn backwards.

Two examples. A «Z» sewn from the top left to the bottom right goes, from right to left, from the top right to the bottom left, at the same heights. An «L» sewn from the top of the stem to the tip of the base: at the top right there is no L, so the right-to-left version starts from the right tip of the base, sews it leftwards, goes up the stem with a hidden running stitch and sews it coming down, to the bottom left.

Then retouch by hand the letters that need it: in the open letter, **Version** switches from one to the other. When saving, the font writes `rtl.svg` too. Making the right-to-left version again makes it from scratch, and the retouches are lost: the program asks first.

![Step 5: the checks and saving](images/07-03-salva.en.png)

## Common errors

- **«I save and nothing happens».** The name or the licence is missing: the message in the panel says which. Both are written in step 1.
- **«The font does not appear in lettering».** The font has not been saved, or you are using the browser version, which has no fonts folder.
- **«The outline is not sewn».** That is right: the outline is only a reference. Punch the letter over it.
- **«My design has disappeared».** It is put aside as long as you are in the Font Creator: **Exit**, on the right of the red bar, brings it back on the canvas.
- **«Ctrl+S does not save my design».** In the Font Creator `Ctrl+S` saves the font. After **Exit** it saves the design again.
- **«The font does not get as large as I want in lettering».** A satin column would go over 7 mm, or under 1 mm when shrinking: the limit comes from the font's widest and narrowest columns.
