# 7.4 Letters that sew well

This page is for people who make a font in the **Font Creator** ([7.3](07-03-font-creator.en.md)). It is advice on drawing letters in satin columns so that they sew cleanly: no thread in sight, no gaps, the right shape. The program does not apply it by itself today: you follow it while you draw.

## The words

- **Column**: a satin column, a stroke of the letter sewn with stitches from one edge to the other ([5.1](05-01-satin-column.en.md), [5.2](05-02-two-rails.en.md)).
- **Pair of stitches**: one stitch from one edge to the other and the one that comes back, a zig and a zag. It is the satin's **Spacing**: with **Spacing** 0.4 mm, 3 pairs are about 1.2 mm of column.
- **Branch**: a stroke that leaves another and ends free, like the arm of an «E» or the leg of a «k».
- **Dead end**: the way to sew a branch. The thread goes to the end of the branch with a hidden running stitch along its centre, then comes back sewing the satin, which covers it.
- **Thread in sight**: a travel stitch left on top of the fabric or of the stitching, where it shows.

## The values at a glance

| What | How much |
|---|---|
| Thread on the fabric inside a letter | None, except between separate pieces (the dot of an «i», accents) |
| Thread over the sewing inside a letter | At most 1 mm |
| Join within one column | 1 pair of stitches, no lock |
| A column going under another | 3 pairs (at least 2), counted at the size you draw at |
| Distance from the opposite edge | At least 0.3 mm |
| Shape seen from outside | At most 0.15 mm from the outline |

## No thread in sight

Thread on the fabric inside a letter: none, except between separate pieces. Over the sewing: at most 1 mm.

The separate pieces are the dot of an «i», an accent. There the **Font Creator** offers **Trim between pieces** ([7.3](07-03-font-creator.en.md#the-tools-of-the-open-letter)).

A letter with branches («E», «F», «k», «T») can be made in two ways, and both are fine:

- **A Split and direct group** ([5.3](05-03-split-direct.en.md)): the simplest way. The group sews by branches: each branch is reached along its centre and covered on the way back ([5.3](05-03-split-direct.en.md#the-sewing-order)). Look at the stitch view: a link can stay over the sewing.
- **Separate columns**, choosing the start and end of each ([8.2](08-02-start-end.en.md)) and the order in the **Sequence** ([8.1](08-01-sequence.en.md)). The program's fonts are made this way, and this is what the manual «Making a font, step by step» teaches.

If you set the **Start of the letter** and the **End of the letter** yourself, put them on a column, not on a passage between two pieces. **Check the font** tells you ([7.3](07-03-font-creator.en.md#the-checks)).

## Where to split a column

Split a column only where the route needs it, and as few times as you can.

If a letter with whole columns does not sew cleanly, cut the column in two where the route needs it.

Where a column is split, the two pieces overlap by **1 pair of stitches**, with no lock. In a **Split and direct** group the overlap is the group's **Overlap (mm)**. If you make two separate columns instead, turn off the lock between the two in the **Sequence** ([8.2](08-02-start-end.en.md#lock-stitches)).

## A column that meets another

When a column ends against another, like the arm of a «T» against the stem, the column that arrives goes under the other:

- by **3 pairs of stitches**, at least 2;
- pairs are counted at the size you draw at (the program's fonts are drawn at 15 mm): when the letter is enlarged, they grow by themselves. If you already draw capitals at 25 mm or more, use **4 pairs**;
- and it stops at least **0.3 mm** before the opposite edge of the column on top, so it does not come out on the other side.

**What lies underneath is sewn first.** The column that goes under is sewn before the one that covers it. You see and change the order in the **Sequence** ([8.1](08-01-sequence.en.md)). If this rule and the one on thread in sight clash, the thread in sight wins.

Two exceptions:

- **Against a flat serif** the stem does not go under: it arrives flush with the serif and stops there (0 pairs).
- **The crossbar of the «H»** goes 3 pairs into both stems, but it is sewn after the left stem and lies over it: that way the thread goes from one piece to the next without showing.

## Corners and points

**A right angle between stem and arm** («L», «E»): the column turns, it is not split. Not with serifs: arm and serif are one single bar, by the serif rule. Draw one column that makes the corner. In the **Corners** tool ([5.4](05-04-corners.en.md)) the **Normal** style puts a diagonal direction line in the corner, from the inner vertex to the outer one, with no cuts.

![An «L» made of one column that turns at the corner, with the Normal style, in the stitch view](images/07-04-l.en.png)

**Two legs that meet in a point** («A»): the leg underneath stays wide up to the top, it does not narrow to a point. The leg on top covers it.

**Two narrow columns side by side** (the two bowls of a «B» against the stem): one disappears under the other, and the one on top widens little by little until it covers it.

## Direction lines

Direction lines give the angle of the stitches ([4.8](04-08-direction.en.md)).

- Each line crosses the column from one edge to the other. The program puts its ends on the edges.
- Never put a single line on the last stitch of a column: put others before it too.
- In corners the line runs diagonally, from the inner vertex to the outer one.

## The shape

Seen from outside, the sewn letter must have the shape of the outline: at most **0.15 mm** off. Load the outline in the **Outlines** step ([7.3](07-03-font-creator.en.md#step-2-outlines)) and trace over it. The program does not measure the difference: check it yourself, zooming in on the canvas in the stitch view (`2`).

## Joined script

The program sews the letters of a joined script as they are drawn ([7.1](07-01-text.en.md#joined-scripts)). In a script where the letters join, follow the pen:

- the stroke is one stroke as far as possible, in the order you would write it;
- where two strokes cross, the one that comes first in the writing lies underneath;
- a column cannot pass over itself. In a loop, split the column with a join of 1 pair of stitches, away from the crossing.

## Examples

- **«i»**: the stem and the dot are two separate pieces. **Trim between pieces** puts a trim between them, and it holds as long as the design is not optimised. **Optimise design** removes the trims written in the font and trims only where needed: beyond **Sew through up to** ([8.8](08-08-optimise-settings.en.md)). A trim you put on the object by hand stays.
- **«T»**: the arm and the stem. One of the two columns goes under the other by 3 pairs, and stops 0.3 mm before the opposite edge. The one underneath is sewn first.
- **«E»**: a **Split and direct** group, or separate columns with their start and end chosen. The stem and the bottom arm turn in the corner, with no cuts. The top and middle arms are branches: they are sewn as dead ends.
- **«A»**: the leg underneath stays wide up to the point; the crossbar goes under both legs.
- **«B»**: the bowls against the stem. Where they are narrow and close, one disappears under the other.

## Common mistakes

- **«I see threads between the parts of the letter».** The columns have no start and end chosen, or the order does not cover the passages. Choose the start and end of each column and change the order in the **Sequence**, or make it a **Split and direct** group.
- **«There is a gap where the columns meet».** The column that arrives does not go far enough under the other: at least 2 pairs of stitches, better 3.
- **«The point of the A is thin and frays».** The leg underneath narrows to a point: keep it wide up to the top.
- **«The satin comes out on the other side of the column».** The column that goes under gets too close to the opposite edge: stop it at least 0.3 mm before.
