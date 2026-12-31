# 8.3 Sewing order

The machine sews the objects one after the other, in the order of the **Sequence** ([8.1](08-01-sequence.en.md)): the first at the top is the first sewn. What is sewn later goes **on top of** what is sewn earlier. That is why the order decides what shows, how many colour changes there are and how many jumps and cuts the machine makes.

You change the order by hand, or the program works it out again with **Optimise**.

## Changing the order by hand

There are three ways:

- **drag** the row in the **Sequence** ([8.1](08-01-sequence.en.md#step-by-step-changing-the-order));
- select the objects and choose **Object ▸ Stitch order**;
- right-click an object: **Stitch order** is there too.

**Object ▸ Stitch order** has four items:

| Item | Key | What it does |
|---|---|---|
| **Sew last (to front)** | `Ctrl+Shift+]` | The selection goes to the end of the sequence: it is sewn last, on top of everything |
| **Sew later** | `Ctrl+]` | Every selected object moves after the unselected object that follows it |
| **Sew earlier** | `Ctrl+[` | Every selected object moves before the unselected object that precedes it |
| **Sew first (to back)** | `Ctrl+Shift+[` | The selection goes to the top of the sequence: it is sewn first, under everything |

The selected objects keep their order among themselves. The items are grey when nothing is selected. Every command is undone with `Ctrl+Z`.

The program does not change the order if the command would move a locked object ([8.4](08-04-organize.en.md#locking)): it says so in a message («Locked: it is not moved, not changed and Optimise does not reorder it…»). On an optimised design it does not change it if the command moves an object whose order Optimise chose, or puts an object between two of them: it opens the **Design optimised** window: «It is locked. To move it, change it, delete it or change the order, De-optimise first…» ([8.9](08-09-after-optimise.en.md#an-optimised-design-is-locked)).

## Optimising the order

**Optimise** works out the needle path of the whole design again, as an expert digitiser would: the order of the pieces, where they start and end, how the machine gets from one to the next. It starts from the **Optimise** button in the design bar and from **Stitch ▸ Optimise**, always with a confirmation.

Use it once, on the finished design. How it thinks is in [8.7](08-07-optimise-design.en.md), its settings in [8.8](08-08-optimise-settings.en.md).

After **Optimise** the order can no longer be changed by hand: to change it, **De-optimise** first ([8.9](08-09-after-optimise.en.md)).

## Seeing the order

- **Start and end** and **Connections**, in the design bar, show where each object starts and ends and how it goes on to the next ([8.2](08-02-start-end.en.md)).
- **Needle path** shows the needle's route in the stitch view ([2.3](02-03-viewing.en.md#the-needle-path)).
- The bottom bar, with **Colour sequence**, gives each colour block a tint of its own ([2.3](02-03-viewing.en.md#the-stitch-colours)).

## Keys

| Action | Key |
|---|---|
| Sew last | `Ctrl+Shift+]` |
| Sew later | `Ctrl+]` |
| Sew earlier | `Ctrl+[` |
| Sew first | `Ctrl+Shift+[` |

## Example: a three-colour logo

![The logo and the colour bar before and after](images/08-03-esempio-tre-colori.en.png)

1. Open a design whose colours alternate in the **Sequence**: red, blue, red, blue, and a black border.
2. Look at the colours in the bottom bar: there are several blocks of the same colour.
3. In the **Sequence** drag the objects of the same colour next to each other, where the overlaps allow it.
4. The black border must be sewn last: select it and press `Ctrl+Shift+]`.
5. Press `2` and turn on **Needle path** to check.
6. When the design is finished click **Optimise** and confirm: the program works out the path of the whole design again ([8.7](08-07-optimise-design.en.md)).

## Common mistakes

- **«I can no longer change the order».** The design is optimised: **De-optimise** first ([8.9](08-09-after-optimise.en.md)).
- **«I pressed Sew later and the object moved one place only».** **Sew later** moves it one place; to send it to the end use **Sew last (to front)**.
- **«The outline disappeared under the fill».** It is sewn before the fill: move it after.
