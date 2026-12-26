# 8.6 The settings of Optimise design

**Optimise design** chooses the order of the pieces and how the machine gets from one to the next: with a straight stitch, with a hidden passage, with a jump or with a trim. How it thinks is explained in [8.5](08-05-optimise-design.en.md). Four settings say how far it may go; three options say which lines take part; two rows are about the passages. NOVAstitch's values are cautious: they prefer one trim too many to a thread that shows.

## Where they are

All the values belong to the design: they are saved in the file and changed in the **Design** tab, **Stitch-out** and **Path optimiser** sections.

| Where | Rows |
|---|---|
| **Stitch-out** section | **Sew through up to**, **Trim jumps over**, the buttons **Use as the base for new designs** and **Restore the NOVAstitch values**, **Jumps without trim up to** and, when it is above 0, **Lock jumps over** |
| **Path optimiser** section, closed at first: click it to open it | **Hidden passages**, **Optimise running and triple stitch too**, **Hidden passages along lines**, **Also along lines of other colours**, **Passage stitch**, **Margin under fills**, **Pieces over the sewing allowed up to** |

Next to the four settings the row shows the recommended range, for example «recommended 2–4 mm».

![Design tab, the Path optimiser section open](images/08-06-ottimizzatore.en.png)

## The four settings

| Setting | What it does | NOVAstitch value | Recommended range |
|---|---|---|---|
| **Sew through up to** | A shorter connection is always sewn in running stitch. A longer one, up to the trim length, is sewn only if what is sewn afterwards covers it | 3 mm | 2–4 mm |
| **Trim jumps over** | A jump longer than this is cut with the trimmer. A shorter one stays a jump | 10 mm | 6–12 mm |
| **Margin under fills** | How far the optimiser tries to keep from the edge of a fill when it runs a connection under it | 1 mm | 0.8–1.5 mm |
| **Pieces over the sewing allowed up to** | A connecting line may cross stitches already sewn only in short pieces: each continuous piece over the sewing is no longer than this | 1 mm | 0.5–1.5 mm |

### Sew through up to

The length is measured between the point where the needle leaves one piece and the point where it enters the next: the real stitches, not the centre lines of the shapes. Two satin columns side by side, for example, have their edges 1–2 mm apart even when their centre lines are more than 3 mm apart.

- Higher: fewer trims and jumps, but a long connection left uncovered shows.
- Lower: more trims and slower sewing, but no straight thread in sight.

### Trim jumps over

A jump is a thread that runs over the fabric with no stitches. Below this length the machine simply jumps; above it, it cuts the thread and picks it up again with tie-offs.

- Higher: fewer cuts and tie-offs, but more threads to snip by hand at the end.
- Lower: more cuts; each one costs time and an extra tie-off.

### Margin under fills

The program can run a running-stitch connection under a fill that is sewn later, instead of jumping. The fill covers the pass right up to its edge: the margin does not decide what shows. It decides how far the optimiser tries to keep from the edge when it chooses the way under the fill.

- Higher: more caution. Useful on light or pale fabrics.
- Lower: more possible ways under the fills, sometimes fewer trims.

### Pieces over the sewing allowed up to

A connecting line that crosses columns already sewn is counted piece by piece: each continuous piece over the sewing must stay within this length. A connection that touches the sewing only at its two ends, within the thickness of the thread (0.2 mm), is always fine.

- Higher: more connections allowed, but a thread over a satin shows.
- Lower: cleaner connections, a few more trims.

## The three options

They are switches, on at the start. They are saved in the design, like the four settings.

| Option | What it does | At the start |
|---|---|---|
| **Optimise running and triple stitch too** | «Reorder and connect running and triple stitch lines too (unlocked ones), not only satins and fills» | on |
| **Hidden passages along lines** | «The thread may run hidden along a running or triple stitch line of the same colour, sewn later, even beyond "Sew through up to". Off: along lines only up to that distance, like any passage.» | on |
| **Also along lines of other colours** | «The thread may also run hidden along a running or triple stitch line of another colour sewn later, even beyond "Sew through up to". Only with "Hidden passages along lines" on. Off: along those lines only up to that distance.» | on |

The texts in quotes are those the program shows when you hover over the row.

### Optimise running and triple stitch too

On: **Optimise design** treats running and triple stitch lines like satins and fills: it puts them in the best order and connects them. A locked line stays where it is, even with the option on.

Off: the lines stay in the design's order.

### Hidden passages along lines

A running or triple stitch line sewn later covers the thread that runs exactly along its path. On: the passage may follow a line **of the same colour** for as long as it needs, even beyond **Sew through up to**.

Off: along lines the hidden passage stops at **Sew through up to**, like any other passage. Beyond that, there is a trim.

### Also along lines of other colours

The same, along lines of **another colour** sewn later.

It counts only with **Hidden passages along lines** on. With the first off, this row is indented, grey and cannot be changed; its value stays saved and comes back when you switch the first on again.

## The passages

| Row | What it does | At first |
|---|---|---|
| **Hidden passages** | «Straight stitch under what is sewn later, to save trims and jumps» | on |
| **Passage stitch** | «Stitch length of the passages the optimiser adds (at most 2.5 mm)». From 1 to 2.5 mm | 2.5 mm |

With **Hidden passages** off, there is a jump or a trim instead of a passage.

## Jumps without a trim

Two rows of the **Stitch-out** section decide what happens to a connection that would be trimmed:

- **Jumps without trim up to**: «A connection between two shapes that would be trimmed is a jump without a trim up to this length; 0: off». At first it is 0.
- **Lock jumps over**: only there when the row above is more than 0. «A jump without a trim up to this length has no lock stitches; a longer one is locked before and after».

## Why the values are cautious

The recommended ranges are narrow on purpose. One more trim costs a few seconds; a straight thread that shows spoils the piece. NOVAstitch's values suit most fabrics. Change them after a test sew-out, not before.

## When to change them

| Fabric or job | What to change |
|---|---|
| Light or pale fabric (shirting, silk, fine jersey), where threads show through | **Margin under fills** towards 1.5 mm, **Sew through up to** towards 2 mm |
| Towelling, fleece, velvet | **Trim jumps over** towards 6 mm, because jumps catch in the pile; **Sew through up to** towards 4 mm, because the running stitch sinks into the pile |
| Pale satins with dark connecting threads, or work seen close up (badges, small lettering) | **Pieces over the sewing allowed up to** towards 0.5 mm |
| Firm fabrics (denim, twill, caps) and production runs, where speed counts | **Trim jumps over** towards 12 mm, if the jumps are easy to snip by hand |

A value outside the recommended range can still be set: the row says «⚠ outside the recommended range (…)».

## Base value and design value

Each setting lives in two places:

- **In Preferences**, **Optimise** tab, **Base values for new designs** section, is the base value: **new designs** start with it.
- **In the design** is its own value: it is saved in the file and changed in the **Design** tab, **Stitch-out** and **Path optimiser** sections. **Optimise design** always uses the design's value.

The **Use as the base for new designs** button, in the **Stitch-out** section, makes the open design's values the base values (sew through, trim, margin under fills, pieces over the sewing).

Changing Preferences does not touch designs already made: they keep their values. So the same file gives the same result on every computer.

The **Restore the NOVAstitch values** button puts back the four base values in the table: «New designs start again with 3 mm, 10 mm, 1 mm and 1 mm». Open and saved designs do not change.

Next to the values the program reminds you that they are for **Optimise design**.

## What is not among them

The contour underlay and the overlap are not among these settings: they depend on the fabric, as before ([1.3](01-03-new-design.en.md#the-fabric)).

## Example: a patch on towelling

1. Open **Preferences** and leave NOVAstitch's values.
2. In the **Design** tab, **Stitch-out** section, set **Trim jumps over** to 6 mm: it applies to this design only.
3. Click **Optimise** in the design bar and confirm.
4. Press `2`, turn on **Needle path** and look at the jumps: those over 6 mm now have a trim.

## Common mistakes

- **«I changed Preferences but Optimise design does the same as before».** Preferences are for new designs; for the open one, change the value in the **Design** tab.
- **«The row says outside the recommended range».** The value can be used, but do a test sew-out.
- **«On another computer it comes out the same even though Preferences differ there».** That is intended: the design carries its own values.
