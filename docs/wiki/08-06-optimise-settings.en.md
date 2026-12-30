# 8.6 The settings of Optimise design

**Optimise design** chooses the order of the pieces and how the machine gets from one to the next: with a straight stitch, with a hidden passage or with a trim. How it thinks is explained in [8.5](08-05-optimise-design.en.md). Here are the rows that guide it. NOVAstitch's values are cautious: they prefer one trim too many to a thread that shows.

## Where they are

All the values belong to the design: they are saved in the file and changed in the **Design** tab.

| Where | Rows |
|---|---|
| **Stitch-out** section | **Sew through up to**, the buttons **Use as the base for new designs** and **Restore the NOVAstitch values** |
| **Path optimiser** section, closed at first: click it to open it | **Settings**, **Optimise running and triple stitch too**, **Hidden passages along lines**, **Also along lines of other colours**, **Margin under fills**, **Pieces over the sewing allowed up to**, **Distance between stops** |

The **Stitch-out** section also has **Trim jumps over**, **Jumps without trim up to** and **Lock jumps over**: they are explained in [8.2](08-02-start-end.en.md#automatic). **Trim jumps over** is for designs that are not optimised; under the row the program says so: «For designs not optimised: «Optimise design» always trims beyond «Sew through up to»».

Next to some rows the program shows the recommended range, for example «recommended 0.8–1.5 mm».

![Design tab, the Path optimiser section open](images/08-06-ottimizzatore.en.png)

## Before and after: six examples

The same design, optimised twice with one value changed. In the figures: in blue, the dimensions measured on the stitches; in red, the thread in sight, with the number the program gives it; the trims numbered, counting the one at the end of the design too; under each version, the line that says why it changes. The red numbers are the program's measure, which looks at five points per stretch: that is why a passage of 3.5 mm can read 3.6.

| Value | The two versions | Trims | Thread in sight | Why |
|---|---|---|---|---|
| [Sew through up to](#sew-through-up-to) | 3 mm / 4 mm | 4 / 1 | 0.0 / 10.5 mm | there are 3.5 mm between the columns: more than 3, it trims; less than 4, it sews straight |
| [Distance between stops](#distance-between-stops) | 1 mm / 5 mm | 1 / 1 | 7.1 / 7.6 mm | 196 places to stop against 60; with 5 mm Optimise takes about half the time |
| [Pieces over the sewing allowed up to](#pieces-over-the-sewing-allowed-up-to) | 0.5 mm / 1.5 mm | 2 / 1 | 0.0 / 1.3 mm | the thread would cross 1.3 mm over the blue column already sewn: more than 0.5, it trims; less than 1.5, it crosses |
| [Margin under fills](#margin-under-fills) | 0 mm / 1.5 mm | 1 / 1 | 0.8 / 0.8 mm | the passage runs 0.5 mm inside the edge of the fill, or 1.5 mm, better covered |
| [Hidden passages along lines](#hidden-passages-along-lines), with [Also along lines of other colours](#also-along-lines-of-other-colours) | off / on | 2 / 1 | 0.0 / 1.6 mm | 7.0 mm between the columns: off, it trims; on, the thread runs hidden for 17.9 mm under the green outline, sewn later |
| [Optimise running and triple stitch too](#optimise-running-and-triple-stitch-too) | off / on | 3 / 1 | 2.5 / 7.5 mm | off, the lines stay in the order drawn (1, 3, 2, 4); on, they go in a row and the next one is 2.5 mm away: it gets there by sewing |

![Sew through up to: 3 mm and 4 mm](images/08-06-coppia-cucitura-dritta.en.png)

![Distance between stops: 1 mm and 5 mm](images/08-06-coppia-punti-di-sosta.en.png)

![Pieces over the sewing allowed up to: 0.5 mm and 1.5 mm](images/08-06-coppia-pezzi-sopra-cucito.en.png)

![Margin under fills: 0 mm and 1.5 mm](images/08-06-coppia-margine-riempimenti.en.png)

![Hidden passages along lines: off and on](images/08-06-coppia-passaggi-lungo-linee.en.png)

![Optimise running and triple stitch too: off and on](images/08-06-coppia-punto-dritto-triplo.en.png)

Which version is better depends on the design and the fabric: the numbers say what changes, not which to choose.

## On an optimised design

An optimised design is locked ([8.7](08-07-after-optimise.en.md)). The rows of the **Stitch-out** section, the fabric and the design's options cannot be changed: **De-optimise** first. The rows of the **Path optimiser** can be changed, but they count only at the next **Optimise design**, which starts after **De-optimise**.

## Sew through up to

On hover: «A shorter connection is always sewn through; a longer one, up to the trim distance, only when what is sewn later covers it». NOVAstitch value: 3 mm, recommended 2–4 mm.

In **Optimise design** it is the limit of every stretch of thread in sight: up to this length it is sewn, beyond it the thread is cut ([8.5](08-05-optimise-design.en.md#hidden-passages)). The stretch is measured from one border to the other, on the real stitches and not on the centre lines of the shapes.

- Higher: fewer trims, but longer straight stretches in sight.
- Lower: more trims and slower sewing, shorter stretches in sight.

## Saved settings

The first row of the **Path optimiser** is **Settings**: «Optimise's settings saved with a name. Choosing one gives the design its values».

- The menu has **The program's values** and the settings you have saved. When the rows match neither, it shows **Changed**.
- **Save as…** asks for a **Name**; **Save** keeps the rows of the **Path optimiser** as they are in the design. With a name already there, the saved one takes the new values.
- With a setting chosen there is also **Delete**.

Saved settings are kept in your folder, like the other presets ([12.4](12-04-nsd-format.en.md)), and apply to every design.

## The options

They are switches, on at the start. They are saved in the design.

| Option | What it does | At the start |
|---|---|---|
| **Optimise running and triple stitch too** | «Reorder and connect running and triple stitch lines too (unlocked ones), not only satins and fills» | on |
| **Hidden passages along lines** | «The thread may run hidden along a running or triple stitch line of the same colour, sewn later, even beyond "Sew through up to". Off: along lines only up to that distance, like any passage.» | on |
| **Also along lines of other colours** | «The thread may also run hidden along a running or triple stitch line of another colour sewn later, even beyond "Sew through up to". Only with "Hidden passages along lines" on. Off: along those lines only up to that distance.» | on |

The texts in quotes are those the program shows when you hover over the row.

### Optimise running and triple stitch too

On: **Optimise design** treats running and triple stitch lines like satins and fills: it puts them in the best order and connects them. A locked line stays where it is, even with the option on. Off: the lines stay in the design's order.

### Hidden passages along lines

A running or triple stitch line sewn later covers the thread that runs exactly along its path. On: the passage may follow a line **of the same colour** for as long as it needs, even beyond **Sew through up to**. Off: along lines the passage stops at **Sew through up to**, like any other passage.

### Also along lines of other colours

The same, along lines of **another colour** sewn later. It counts only with **Hidden passages along lines** on. With the first off, this row is indented, grey and cannot be changed; its value stays saved and comes back when you switch the first on again.

## The values

| Row | On hover | NOVAstitch value | Recommended |
|---|---|---|---|
| **Margin under fills** | «A passage under a fill sewn later keeps, where it can, at least this far from its border» | 1 mm | 0.8–1.5 mm |
| **Pieces over the sewing allowed up to** | «A line of straight stitch may run over stitching already sewn for at most this length in one go» | 1 mm | 0.5–1.5 mm |
| **Distance between stops** | «Every how many millimetres, along a column, Optimise may stop, go and sew something else and come back.» | 1 mm, from 1 to 5 mm | — |

**The passages' stitch.** Optimise's passages take the stitch length of the design's first plain running stitch line. If the design has none, they take the running stitch new objects start with: 2.5 mm, unless the fabric or the preset changes it. There is no row to choose it.

### Margin under fills

The program can run a straight-stitch connection under a fill that is sewn later. The fill covers the passage right up to its edge: the margin does not decide what shows, but how far Optimise tries to keep from the edge when it chooses the way under the fill.

- Higher: more caution.
- Lower: more possible ways under the fills.

### Pieces over the sewing allowed up to

A passage that runs over columns already sewn is counted piece by piece: each piece in one go over the sewing must stay within this length. Locks do not count ([8.5](08-05-optimise-design.en.md#over-the-sewing-allowed-and-not-allowed)).

- Higher: more connections allowed, but a thread over a satin shows.
- Lower: cleaner connections, a few more trims.

### Distance between stops

Optimise may sew a column in parts ([8.5](08-05-optimise-design.en.md#columns-sewn-in-parts)). This row says every how many millimetres, along the column, it may stop. The program advises: «The base is 1 mm. For large, long shapes try about 3 mm: usually less thread in sight and less time. In letterings little changes.»

## Outside the recommended range

The value can still be set: the row says «⚠ outside the recommended range (…)». Do a test sew-out.

## Base value and design value

Four values live in two places: **Sew through up to**, **Trim jumps over**, **Margin under fills** and **Pieces over the sewing allowed up to**.

- **In Preferences**, **Optimise** tab, **Base values for new designs** section, is the base value: **new designs** start with it.
- **In the design** is its own value: it is saved in the file and changed in the **Design** tab. **Optimise design** always uses the design's value.

The **Use as the base for new designs** button, in the **Stitch-out** section, makes the open design's values the base values (sew through, trim, margin under fills, pieces over the sewing).

Changing Preferences does not touch designs already made: they keep their values. So the same file gives the same result on every computer.

The **Restore the NOVAstitch values** button puts back the four base values: «New designs start again with 3 mm, 10 mm, 1 mm and 1 mm». Open and saved designs do not change.

## What is not among them

The contour underlay and the overlap are not among these settings: they depend on the fabric ([1.3](01-03-new-design.en.md#the-fabric)).

## Example: a large, long shape

1. In the **Design** tab, **Path optimiser** section, set **Distance between stops** to 3 mm: it applies to this design only.
2. Click **Optimise** in the design bar and confirm.
3. Read the before → after message ([8.5](08-05-optimise-design.en.md#the-before--after-message)). If the value suits other designs too, save it with **Save as…**.

## Common mistakes

- **«I changed Preferences but Optimise design does the same as before».** Preferences are for new designs; for the open one, change the value in the **Design** tab.
- **«I cannot change Sew through up to».** The design is optimised: **De-optimise** first.
- **«The row says outside the recommended range».** The value can be used, but do a test sew-out.
- **«On another computer it comes out the same even though Preferences differ there».** That is intended: the design carries its own values.
