# 8.6 Before you optimise: preparing the design

**Optimise design** finds the route, but it finds it within the design you give it: the order of the colours, the distances between the pieces, the kinds of fill, the locked pieces. These ten rules prepare the design so that Optimise can do its job. How it thinks is explained in [8.7](08-07-optimise-design.en.md); real examples are in [8.5](08-05-optimise-in-practice.en.md).

The **3 mm** of rules 3 and 4 is the base value of **Sew through up to** ([8.8](08-08-optimise-settings.en.md#sew-through-up-to)): a shorter connection is always sewn. If that value is different in your design, yours is what counts.

In the figures: the same design, optimised with the program, the right way and the wrong way. In blue, the dimensions measured on the stitches; in red, the thread in sight, with its length on the fabric; the trims numbered, counting the one at the end of the design too; light blue dashes, the thread hidden under a piece sewn later. The total of thread in sight, at the top, is the program's, which measures in fifths of a stretch: that is why it can be slightly different from the sum of the red numbers.

## 1. Decide first what goes underneath and what goes on top

You decide the order of the threads, in the **Sequence** ([8.1](08-01-sequence.en.md)). **Optimise design** works within that order: it does not decide which colour goes on top and which underneath. You choose the order of the colours; Optimise finds the route.

- **The colour you sew first is underneath.** Optimise keeps the colours in the order of the Sequence; it changes the order of the pieces of one colour, not the order of the colours.
- **Plan it before you optimise:** what goes on top, what goes underneath, what must cover the passages. A hidden passage goes under a piece sewn later ([Hidden passages](08-07-optimise-design.en.md#hidden-passages)), never under one already sewn.
- **An example: two blue columns at the sides of a red fill.** The red is 30 mm wide; on the stitches there are 31.8 mm between the two columns, and each column is 0.9 mm from the red.
  - **Blue before red** (Sequence: Blue, Blue, Red): the blue passes under the red, which is not sewn yet, and joins the other column; the red covers it. **1 trim**; the two short bits of 0.9 mm between column and red stay in sight (the program counts 1.2 mm).
  - **Red before blue** (Sequence: Red, Blue, Blue): the red is already sewn, and the blue cannot pass under it. The 31.8 mm between the columns are more than **Sew through up to**, and the thread is trimmed: **2 trims**, one more.

![Blue first: one trim. Red first: two trims](images/08-06-regola-1.en.png)

One case to know: a **hidden** object (eye off) is not sewn and does not separate the colours. Two objects of the same colour with only a hidden object between them are, for Optimise, one piece of a single colour, and it may sew them in any order; the hidden object goes back after the one that came before it in the design.

## 2. Keep pieces of the same thread next to each other in the Sequence

Two blue columns and a red fill between them, as in rule 1.

- **The right way** (Sequence: Blue, Blue, Red): the two blues come one after the other. The blue passes under the red, which is sewn later, and joins the other column: **1 trim, 1 colour change**.
- **The wrong way** (Sequence: Blue, Red, Blue): the red is in between. The machine changes thread **twice** and the second blue is taken up again from the start.

![Rule 2: the two blues one after the other, one colour change; the red in between, two](images/08-06-regola-2.en.png)

## 3. What covers must come close: less than 3 mm of fabric

The hidden passage runs under the piece sewn later; where that piece does not reach, the thread stays in sight.

- **The right way:** between the blue column and the red there are **1.9 mm** of fabric, less than 3. The blue sews through and slips under the red, which covers most of it: **1 trim**, 3.2 mm of thread in sight.
- **The wrong way:** the red is narrower and between column and red there are **4.9 mm**, more than 3. The thread would stay in sight, and Optimise trims: **2 trims**.

![Rule 3: 1.9 mm of fabric, one trim; 4.9 mm, two](images/08-06-regola-3.en.png)

## 4. Pieces of the same thread within 3 mm of each other, also between the lines of a lettering

Four blue columns, one beside the other.

- **The right way:** there are **2.3 mm** between one column and the next, less than 3. Optimise sews them all in a row: **1 trim**; the short stretches between the columns stay in sight (6.6 mm in all).
- **The wrong way:** **3.8 mm**, more than 3: a trim after every column, **4 trims**.

It holds for every connection, also the one from the end of one line of a lettering to the next line.

![Rule 4: 2.3 mm between the columns, one trim; 3.8 mm, four](images/08-06-regola-4.en.png)

## 5. One blue, not two almost the same

For the machine, two blues that are almost the same are two threads.

- **The right way:** the four columns in the same blue are sewn in a row: **1 trim, no colour change**.
- **The wrong way:** **Blue** and **Similar blue** in turn. The machine changes thread **3 times**.

![Rule 5: one blue, no colour change; two blues almost the same, three changes](images/08-06-regola-5.en.png)

## 6. The outline last

Two blue columns inside a red running-stitch outline.

- **The right way** (Sequence: Blue, Blue, Red): the blue runs along the outline, 0.9 mm from the columns, and the outline sewn afterwards covers it: **1 trim**, 1.3 mm of thread in sight.
- **The wrong way** (Sequence: Red, Blue, Blue): the outline is already sewn and covers nothing any more. There are 9.8 mm between the columns, more than 3: the thread is trimmed, **2 trims**.

![Rule 6: the outline last, one trim; first, two](images/08-06-regola-6.en.png)

## 7. Lock only what must stay put

A locked piece ([8.4](08-04-organize.en.md#locking)) stays as it is: Optimise does not reorder it and does not change where it starts and ends.

- **The right way:** nothing locked. Optimise chooses the order, the starts and the ends, and sews the four columns in a row: **1 trim**.
- **The wrong way:** the same columns, all locked. Each one stays as it was, and the thread is trimmed every time: **4 trims**.

![Rule 7: nothing locked, one trim; everything locked, four](images/08-06-regola-7.en.png)

## 8. For the connections, choose tatami

Of a **Tatami** fill, Optimise chooses where to go in and where to come out. The other fills stay as they are.

- **The right way:** two blue columns and, between them, a **Tatami** fill in the same blue. One thread: **1 trim**.
- **The wrong way:** the same fill as **Contour**. It stays as it is: **3 trims**, two more.

![Rule 8: the tatami, one trim; the Contour fill, three](images/08-06-regola-8.en.png)

## 9. Optimise at the end

Use **Optimise design** once, on the finished design. An optimised design is locked: to change it, first **De-optimise** ([8.9](08-09-after-optimise.en.md#de-optimise)), then edit it, then optimise again.

## 10. Don't like the result? De-optimise, change the order, optimise again

**De-optimise** ([8.9](08-09-after-optimise.en.md#de-optimise)) takes the design back to how it was before Optimise. Change the order in the **Sequence** ([8.1](08-01-sequence.en.md)), or the design following the rules above, and optimise again.
