# 9.2 Fitting the design to your own threads

A design that was imported or digitized from a picture has its own colours, which often are not the spools you have in the workshop. The program can give each thread of the design the nearest spool **among those you own** (**My threads**) or among those of a thread chart.

The original colour of each thread is remembered: you can fit again, with another choice, or go back to the starting colours whenever you want.

How colours are chosen one by one is explained in [9.1](09-01-colours.en.md).

## My threads

**My threads** is your collection of spools. It stays in the program and applies to all designs.

It is in the **Thread colours** window (**Threads ▸ Thread colours…**), on the right, in the **My threads** tab. The number beside the name says how many spools you have. The tab has two views: **My collection** and **Add from charts**.

### Step by step: entering your spools

1. Open **Threads ▸ Thread colours…** and click the **My threads** tab.
2. Click **Add from charts**.
3. Choose your brand's chart and click the colours you own: «Click the colours you own — they get a check mark; click again to take them out. Search by code or name.»
4. Repeat with the other charts, if you have threads of several brands.
5. Click **My collection** to see the list.

In the **Thread charts** tab the colours that are in your threads have a check mark.

### Other ways to fill the collection

At the top of the tab there are four buttons:

| Button | What it does |
|---|---|
| **Add the design's threads to My threads** | Puts the open design's threads into the collection. Those already there are skipped |
| **Import spools from a .gpl palette** | Adds the spools of a `.gpl` file |
| **Export My threads as a .gpl palette** | Saves the collection to a `.gpl` file, for example to take it to another computer |
| **Remove every spool from My threads** | Empties the collection, after a confirmation question |

### The collection

In **My collection** the spools are grouped by brand. The **Search … spools** field searches by brand, name, code or colour. A spool the design already uses has the **in design** mark. The **×** removes it from the collection.

If a thread is chosen in the list on the left, **Closest for …** appears at the top: the four spools of the collection nearest to that thread. A click on a spool, here or in the list, gives it to the chosen thread: «Give … this spool».

## Fitting the design

### The quick way

**Threads ▸ Fit design to My threads** gives each thread the nearest spool of your whole collection. The program says how many threads it fitted: «Fitted … threads to your spools», with how many are «sharing a spool» and how many are «without a close spool».

**Threads ▸ Match all to …** does the same with the thread chart used last (at the start **Madeira Rayon**): its name is written in the command.

If the collection is empty, the program says so and reminds you where to add the spools: **Thread colours…**, **My threads** tab.

### In the Thread colours window

Below the sequence strip there is the **Fit threads to** row.

1. In the **Fit threads to** list choose where to look for spools:
   - **All my threads (…)**;
   - a single brand of your threads, or a single product line;
   - **… (chart on the right)**: the chart chosen in the **Thread charts** tab.
2. The button beside it shows the matching options (see below). At the start it is **Faithful**.
3. Click **Fit all**: every unlocked thread takes a spool. To fit one thread only, choose it in the list and click **Fit selected**.

The whole fit is a single `Ctrl+Z` step.

### The report

After fitting, the window shows:

- a box with how many threads were fitted and the average ΔE;
- **Merged colours:** the different colours (ΔE 3 and up) that ended up on the same spool, «— use “Distinct” or lock one to keep them apart»;
- **No close spool (ΔE > 6):** the threads whose best spool is far off;
- on the right of the row, **ΔE avg … · worst …**: «Colour difference between the original colours and the spools (CIEDE2000)».

The sequence strip shows two rows: **Sewn**, the spool of each block, and **Needs**, the original colours that spool sews.

In the list, each fitted thread shows the original colour, the arrow and the ΔE. If several threads have the same spool, a mark with the number says so: «… more threads on this spool — sewn as one colour».

### Choosing a different spool for a thread

Click a thread in the list. Above the list a strip appears: on the left the colour wanted, with its name, then the five best spools for that thread, with the code, the ΔE and, if there is one, the shift in hue (in degrees) and in saturation (in percent). A click on a spool gives it to the thread.

### Locking a thread

The padlock of a row locks the thread: «Lock: fitting keeps this spool». A locked thread does not change with **Fit all** and is not merged by **Merge similar**. Use it for a colour the customer wants exact, for example the brand colour.

## The matching options

The button beside the **Fit threads to** list opens the **Thread matching** box: «How threads are matched to spools». At the bottom of the box there is a preview of the result with the chosen options: average ΔE, worst, how many spools, how many colours merged and how many «poor» (ΔE above 6). The design does not change until you click **Fit all**.

At the top there are five ready choices:

| Choice | What it does |
|---|---|
| **Faithful** | «The closest spool for every colour (CIEDE2000)» |
| **Keep hue** | «Hue shifts cost most: orange stays orange, it may get lighter or darker instead» |
| **Vivid** | «Keeps colours saturated: thread on fabric reads duller than a screen» |
| **Distinct** | «Every colour its own spool, kept apart, light-to-dark order and contrast kept» |
| **Few spools** | «The best 6 spools for the whole design — fewer colour changes» |

Below, the options one by one. If you change one, the ready choice no longer applies and your own settings remain.

| Option | What it does | At the start | Values |
|---|---|---|---|
| **Lightness** | «How much lightness differences count» | 1 | 0.25 to 3 |
| **Saturation** | «How much saturation (chroma) differences count» | 1 | 0.25 to 3 |
| **Hue** | «How much hue shifts count (orange turning red)» | 1 | 0.25 to 3 |
| **Saturation boost** | «Match against more saturated colours: thread on fabric reads duller than a screen» | 0 | 0 to 0.6 |
| **One spool each** | «Different colours get different spools (when there are enough)» | off | |
| **Min. distance** | «Fitted colours stay at least this far apart» | 0 ΔE | 0 to 20 ΔE |
| **Light order** | «A lighter colour never gets a darker spool than a darker one (shading stays shading)» | off | |
| **Neighbour contrast** | «Colours that touch in the design keep about their contrast» | off | |
| **Spool budget** | «Use at most this many spools for the whole design (0 = no limit) — fewer colour changes» | 0 | 0 to 64 |
| **Prefer owned** | «With a chart as target: spools in My threads win close calls» | off | |
| **Prefer brand** | «Spools of this brand win close calls» | **Any** | the brands of your threads |
| **Fabric aware** | «Avoid spools that almost match the fabric colour (they vanish)»; when on, it shows the minimum distance from the fabric | on, 8 ΔE | 2 to 30 ΔE |

The program remembers the options, and also uses them for **Threads ▸ Fit design to My threads** and **Threads ▸ Match all to …**. The ready choice can also be changed in **Edit ▸ Preferences…**, **Threads** tab, **Matching** section, **Fit threads** row. In the same tab, the **My threads** section says how many spools you have and opens **Thread colours…**.

## Going back to the original colours

- **One thread**: in the list, the **Back to the original colour** button beside the ΔE.
- **All threads**: **Revert all** in the **Fit threads to** row: «All threads back to their original colours (also undoes merges)».
- **From the menu**: **Threads ▸ Revert fitted colours**. The program says how many threads went back to their original colours.

Every new fit always starts from the original colours, not from the result of the previous one. So you can try one brand's chart, then your threads, then another choice, without losing anything.

## Applying a thread list

DST and EXP files do not store colours ([1.4](01-04-files.en.md#embroidery-files-dst-pes)). They often come with a thread list: a TXT, COL, EDR or INF file. The program applies it to the design.

1. Choose **Threads ▸ Thread list ▸ Apply (TXT, COL, EDR, INF)…**, or open the list file directly ([1.4](01-04-files.en.md#opening)).
2. The **Apply thread list** window opens: «Colour block 1 gets the first thread of the list, block 2 the second, and so on».
3. Check the rows: on the left the design's block with its colour, on the right the thread of the list. «keeps its colour» means the list has no thread for that block.
4. If the list only has catalogue numbers, without colours, choose the chart in **Match numbers in**.
5. Click **Apply**.

If the list is shorter or longer than the colour blocks, the program warns: «The list is shorter: …» or «The list is longer: … — is it the list of this design?». **Other file…** chooses another list.

To save the design's thread list there is **Threads ▸ Thread list ▸ Export (TXT)…**.

## Example: a logo on the spools you have

1. Open **Threads ▸ Thread colours…** and click the **My threads** tab.
2. Click **Add from charts**, choose **Madeira Rayon** and click the colours you have in the workshop.
3. Open a design with its own colours, for example a logo digitized from a picture ([3.8](03-08-digitize.en.md)).
4. Go back to **Thread colours**. In **Fit threads to** choose **All my threads**, then click **Fit all**.
5. Read the report. One colour is under **No close spool**: click that thread and look at the strip of the five best spools; choose the one you like best.
6. The brand colour must stay as it is: click its padlock.
7. Open the options, choose **Few spools** and click **Fit all**: the design uses at most 6 spools, the locked thread does not change.
8. Not convinced: click **Revert all** and try again with **Faithful**.

## Common mistakes

- **«Fit design to My threads does nothing».** The collection is empty: first add your spools in the **My threads** tab.
- **«Two different colours became the same».** They have the same nearest spool. Choose **Distinct**, turn on **One spool each**, or lock one of the two.
- **«A thread does not change».** It is locked: look at the padlock in its row.
- **«The white disappeared on the white T-shirt».** Turn on **Fabric aware**: the program avoids spools almost equal to the fabric.
- **«I fitted twice and the colours drifted further and further».** That does not happen: every fit starts from the original colours. If the colours are far off, your collection has no close spools: look at the **worst** ΔE.
- **«I lost the original colours».** They are not lost: **Revert all** or **Threads ▸ Revert fitted colours** put them back.
- **«The thread list gave the wrong colours».** The list goes in colour block order: block 1 takes the first thread, block 2 the second. If you changed the sewing order, the blocks no longer match the list: apply the list before reordering.
