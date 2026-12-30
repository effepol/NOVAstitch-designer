# 8.6 The settings of Optimise design

**Optimise design** chooses the order of the pieces and how the machine gets from one to the next: with a straight stitch, with a hidden passage or with a trim. How it thinks is explained in [8.5](08-05-optimise-design.en.md). Here are the rows that guide it. NOVAstitch's values are cautious: they prefer one trim too many to a thread that shows.

## Where they are

All the values belong to the design: they are saved in the file and changed in the **Design** tab.

| Where | Rows |
|---|---|
| **Stitch-out** section | **Sew through up to**, the buttons **Use as the base for new designs** and **Restore the NOVAstitch values** |
| **Path optimiser** section, closed at first: click it to open it | **Settings**, **Optimise running and triple stitch too**, **Hidden passages along lines**, **Also along lines of other colours**, **Margin under fills**, **Pieces over the sewing allowed up to**, **Distance between stops** |

The **Stitch-out** section also has **Trim jumps over**, **Jumps without trim up to** and **Lock jumps over**: they are explained in [8.2](08-02-start-end.en.md#automatic). **Trim jumps over** applies to designs that are not optimised: in **Optimise design**, beyond **Sew through up to**, the thread is always cut.

Next to some rows the program shows the recommended range, for example «recommended 0.8–1.5 mm».

![Design tab, the Path optimiser section open](images/08-06-ottimizzatore.en.png)

<!-- Here the before-and-after pairs (B68), after the decision-maker's yes. -->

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

<!-- «Hidden passages» (r.set.hiddenRuns) leaves the panel (board B76.4): at 294ad593 the row is still there (in the screenshot too); nothing is written about it here. «Passage stitch» (r.set.runLength): at 294ad593 the Optimise route does not read it (stradaA.ts passes runLength: passageLength(doc.objects), postman.ts: the stitch of the design's first plain running line, else 2.5 mm). Asked on the board whether the row stays; until then its effect is not described here. -->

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
