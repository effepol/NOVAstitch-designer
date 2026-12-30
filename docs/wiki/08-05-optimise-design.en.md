# 8.5 How Optimise design thinks

**Optimise design** works out the needle path of the whole design again, the way an expert digitiser would. It does not change the shapes or the stitches, and it does not change the order of the colours: you choose that in the **Sequence** ([Before you optimise: the order of the threads](#before-you-optimise-the-order-of-the-threads)). Within that order it changes the order of the pieces, where each piece starts and ends, and how the machine gets from one piece to the next.

Use it once, on the finished design. Before it starts, the program asks you to confirm: «Optimise reorders and changes the whole design. You can go back with De-optimise or Undo.» On a design already optimised it does not start: «The design is already optimised: De-optimise it first.» The settings that guide it are in [8.6](08-06-optimise-settings.en.md); what happens afterwards (Sequence, **De-optimise**, fabric changed) is in [8.7](08-07-after-optimise.en.md).

## The digitiser's criterion

First of all, two rules that are not traded for anything: no stretch of thread in sight longer than **Sew through up to**, and no piece over the sewing beyond **Pieces over the sewing allowed up to** ([Over the sewing](#over-the-sewing-allowed-and-not-allowed)). One trim fewer is not worth a thread that shows.

Then, between two paths, **Optimise design** chooses the one with fewer, in this order:

1. **trims**: each trim stops the machine, cuts the thread and needs locks;
2. **jumps**: threads running over the fabric with no stitches, to be cut by hand;
3. **straight stitch in sight**: a connection that nothing covers;
4. **empty travel**: the needle's moves between one piece and the next.

One trim fewer counts for more than any amount of empty travel. That is why the optimised path can look longer and sew better.

## Starting it

**Optimise design** starts from two places:

- the **Optimise** button in the design bar;
- the menu **Stitch ▸ Optimise**.

The program asks you to confirm, with a note: «The calculation can take a long time, even a few minutes on a large design. While it runs the design cannot be changed; you can stop it at any time.» If a **stop** is on a free piece, the confirmation has one more line: «There is a stop on a free piece. To keep it in place, lock the piece.» Optimise works all the same: a stop keeps its place only on a locked piece.

Click **Optimise** to start, **Cancel** to leave it.

![The confirmation before Optimise design](images/08-05-conferma.en.png)

## Before you optimise: the order of the threads

You decide the order of the threads, in the **Sequence** ([8.1](08-01-sequence.en.md)). **Optimise design** works within that order: it does not decide which colour goes on top and which underneath. You choose the order of the colours; Optimise finds the route.

1. **The colour you sew first is underneath.** Optimise keeps the colours in the order of the Sequence; it changes the order of the pieces of one colour, not the order of the colours.
2. **Plan it before you optimise:** what goes on top, what goes underneath, what must cover the passages. A hidden passage goes under a piece sewn later ([Hidden passages](#hidden-passages)), never under one already sewn.
3. **An example: two blue columns at the sides of a red fill.** The red is 30 mm wide; on the stitches there are 31.8 mm between the two columns, and each column is 0.9 mm from the red.
   - **Blue before red** (Sequence: Blue, Blue, Red): the blue passes under the red, which is not sewn yet, and joins the other column; the red covers it. **1 trim**; the two short bits of 0.9 mm between column and red stay in sight (the program counts 1.2 mm).
   - **Red before blue** (Sequence: Red, Blue, Blue): the red is already sewn, and the blue cannot pass under it. The 31.8 mm between the columns are more than **Sew through up to** (3 mm), and the thread is trimmed: **2 trims**, one more.
4. **If the result is not the one you want:** **De-optimise** ([8.7](08-07-after-optimise.en.md#de-optimise)), change the order in the Sequence and optimise again.

![Blue first: one trim. Red first: two trims](images/08-05-ordine-dei-fili.en.png)

One case to know: a **hidden** object (eye off) is not sewn and does not separate the colours. Two objects of the same colour with only a hidden object between them are, for Optimise, one piece of a single colour, and it may sew them in any order; the hidden object goes back after the one that came before it in the design.

## What stays as it is and what changes

- Shapes, stitches, colours and stitch types do not change. The exception is the letters of a lettering sewn as the font's author made them ([Letterings](#letterings)).
- An object **locked** with the padlock keeps its place in the order, with its start and its end.
- An object set to **Don't optimise** (the third state of the Sequence padlock, [8.1](08-01-sequence.en.md)) comes out stitch by stitch as it was; Optimise works on the rest around it.
- Tatami **fills**, with their varieties, including those whose start and end were set by hand: the program chooses where they start and end, on the outline. When the thread leaves the fill with a passage, without a trim, the fill ends right on the outline; otherwise start and end lie 0.3 mm inside. Starts and ends set by hand are not kept: **De-optimise** brings them back.
- The other fills (the other methods, the layers of a gradient or a tartan, those whose density changes) stay as they are, like a locked object: their place in the order, their start, their end and their stitches.

## «Split and direct» groups

A group made with **Split and direct** ([5.3](05-03-split-direct.en.md)) goes into **Optimise design** as **one piece**, as a tatami fill does: Optimise chooses its place in the order, where to enter it and where to leave it, and may pass under it. Inside, the group is sewn by its own route, from the entry to the exit chosen.

- The start and end set by hand on the group are not looked at, as in a tatami; **De-optimise** brings them back.
- A group set to **Don't optimise** stays stitch by stitch as it is.
- Inside the group, a connection up to **Sew through up to** is sewn, that of the dot of an «i» too; beyond it, the thread is cut. Never a jump.
- A group drawn over a fill of its own thread stays over it.
- A group in more than one thread, or with another colour between its pieces, is optimised column by column.

## Columns sewn in parts

A digitiser does not always sew a satin column in one go. They sew part of it, move to another shape, then come back to finish the column. **Optimise design** does the same: it splits a column into parts when that saves a trim.

The underlay of a column is sewn only once, with the first part.

## Hidden passages

To get from one piece to the next without a trim, the thread runs in straight stitch **under what is sewn later**. Once the next piece is sewn, the passage no longer shows.

- A stretch of thread **in sight** is sewn up to **Sew through up to**; beyond it, the thread is cut there, with locks on both sides. This holds for the whole design, letterings included, and also for a stretch that was already in the design or in the font. Only those chosen by hand stay.
- The stretch is measured from one border to the other: the part that runs over a piece already sewn, or under one sewn later, is not on the fabric. Two passages in a row with nothing sewn between them are one stretch. Thread that runs exactly along a line of the same thread is not in sight.
- Where a stretch in sight would stay within **Sew through up to**, Optimise sews it and does not add a trim.
- Under a **fill**, the passage keeps **Margin under fills** away from the edge.
- Along a **running or triple stitch line** sewn later, the passage may be longer than **Sew through up to**: the line covers it. Two options decide this for lines of the same colour and of other colours ([8.6](08-06-optimise-settings.en.md)).

## Sparse satin along the columns

Sometimes the thread has to go back **along a column already sewn in the same thread**. A straight stitch over the satin would show. There, the digitiser sews a sparse zigzag from one rail to the other, in the direction of the satin stitches underneath: **sparse satin**. **Optimise design** does the same.

- Two points on the same rail are 0.9 mm apart.
- The sparse satin stays inside the column: it does not sew on the edge of the column's end.
- Under 1 mm the passage stays straight stitch.
- It is not used over a column of **another colour**: there the trim stays.
- Sparse satin is allowed: it is not «over the sewing not allowed».

## Letterings

- **Letters as the font's author made them.** Letter by letter, in sewing order, Optimise also tries the letter sewn as in the font: its order, its direction and its repeats. It keeps it only if the whole design comes out better, never with one trim more, and never with a stretch in sight longer than **Sew through up to** beyond what was there already.
- It does not try a letter with a locked or hidden object, a letter with the S or the E moved by hand, or a letter in more than one thread. A letter the font makes in more than one colour stays as it is. If the lettering's font is no longer there, its letters are not tried: Optimise goes on without them.
- **Starts and ends of columns.** The start and end the font gives the satin columns of a letter do not bind the route. Those set by hand, and those of a locked object, stay.
- **Locks.** An optimised lettering always begins and ends with a lock, also when Optimise changes the order of its columns.
- **Trims written in the font** (for example before a dot or an accent) only say where the letter may begin: Optimise keeps them when they help. Those set by hand always stay, as do the one chosen between the letters, stops and those of a locked object.
- **Letters with a fill** stay as drawn: Optimise does not change them, and a lettering that has one stays held.
- **Trim over.** Optimise uses the design's rules, not the **Trim over** chosen for a lettering ([7.1](07-01-text.en.md#in-the-properties-panel)). The value stays written in the lettering, but does not hold until you edit the lettering; letterings with a locked object do not change.

A running line sewn an even number of times ends where it begins: the route leaves it from that point, never from the other end.

## Over the sewing: allowed and not allowed

A passage may run **over the sewing** (over stitches already made) only in short pieces. Each continuous piece over the sewing must stay within the design's **Pieces over the sewing allowed up to**: 1 mm by default.

- Within the value: **allowed over the sewing**. The thread disappears among the stitches.
- Beyond the value: **over the sewing not allowed**. The thread shows on top of the embroidery.

- Locks do not count as thread over the sewing: their stitches back and forth, and the column's last half stitch before its lock, on the edge, in the same thread and the same direction. The thread that arrives there does count.
- If the best route has a single piece over the sewing beyond the value, Optimise cuts the thread there and keeps the rest. It does not cut where the cut's lock would fall on a column already sewn, nor where it would leave a stretch in sight beyond **Sew through up to**.

The same goes for a passage that **crosses** a column: straight across is allowed only under 1 mm. Beyond that, **Optimise design** prefers to run along the column in sparse satin, or to trim.

A piece of straight stitch **in sight over another colour's fill** longer than **Sew through up to** also counts as worse.

## The net: never worse than before

When the calculation ends, the program works out the real stitches of the design before and of the optimised one, and measures both. It keeps the optimised design **only if it is better**. The first item that changes decides, in this order:

1. an **unsewn** part: if the optimised design leaves part of the design unsewn, it is never kept;
2. a **stretch in sight** longer than **Sew through up to** that the design before did not have: the optimised design is not kept. If the design before had one and the optimised design does not, the optimised design wins;
3. **pieces over the sewing** beyond the allowed value: first how many, then how long;
4. **pieces in sight over another colour's fill**: how many, then how long;
5. **trims**;
6. **jumps without a trim**;
7. **thread in sight**;
8. **sparse over the columns**;
9. **allowed over the sewing**;
10. **travel with the thread cut**: the needle's travel from each trim or colour change to the first stitch sewn after it.

Two lengths less than 0.1 mm apart count as equal. If the optimised design is not better, the design stays as it was and there is nothing to undo.

## The before → after message

**Optimise design** always says how it went:

- applied: it says what changed, item by item, in the same order as the net, for example «Optimise design: Trims from 14 to 1.» «Optimised in 0:42» also appears.
- left as it is, for whatever reason: «No improvement found · 0:42», with the calculation time in minutes and seconds.

## While it runs

The calculation can take a while, even a few minutes on a large design. Meanwhile the design cannot be changed. The **Optimising…** window shows:

- the phases: **Reading the design**, **Order of the pieces**, **Links and jumps**, **Check**, **Applying**;
- the progress bar;
- «Time elapsed: …» and «Time left: about …» (at first «Time left: estimating»).

**Stop** ends the calculation: «Optimisation stopped: the design has not changed.»

![The «Optimising…» window with the phases](images/08-05-avanzamento.en.png)

## Going back

- `Ctrl+Z` undoes **Optimise design**.
- **De-optimise** brings the design back to how it was before **Optimise design** ([8.7](08-07-after-optimise.en.md)).
- An optimised design is locked: it is not moved, changed or reordered ([8.7](08-07-after-optimise.en.md#an-optimised-design-is-locked)).
- To change an optimised design: **De-optimise**, make your changes, then **Optimise design** again.

## Common mistakes

- **«Optimise design changed nothing.»** The program found no better path than the one there was. Objects locked or set to **Don't optimise** and fills that are not tatami stay as they are.
- **«The path is longer than before.»** That is intended: fewer trims and less thread in sight are worth more than empty travel.
- **«I optimised and then edited the design.»** First **De-optimise**, then edit, then **Optimise design** again.
